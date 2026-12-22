#!/usr/bin/env python3
"""リポジトリの様子を 1 枚の静的な HTML にまとめる。

見せるもの:
    - 開いている課題と PR（autonomous の課題は、チェックリストの進み具合・確認を待っている PR・最後のメモも）
    - 数の推移（開いている課題・PR、見直しどきの文書）の小さなグラフ
    - 直近 7 日のふりかえり（マージした PR・閉じた課題・足した文書）
    - 文書の古さ（「調べた日: YYYY-MM-DD」から、無ければ Git の最終更新日から何日たったか）

推移は、公開中のページの history.json（--history-url）を読んで今日の分を足し、出力先に書く。
main にはコミットしない。読めなければ今日の分から貯め直す。

GitHub の API は、環境変数 GITHUB_TOKEN があればそれで、なければトークンなしで読む。
読むのは公開の情報だけ。取れなかったときは、その欄に理由を書いてページは作る。
Python の標準ライブラリだけで動く。

使い方（リポジトリ直下で）:
    python3 lab/python/repo-dashboard/dashboard.py --out /tmp/status
    python3 lab/python/repo-dashboard/dashboard.py --out /tmp/status --offline  # GitHub を読まない
    python3 lab/python/repo-dashboard/dashboard.py --out /tmp/status \
        --history-url https://example.github.io/inventory/status/history.json  # 推移を続ける
"""

from __future__ import annotations

import argparse
import fnmatch
import html
import json
import os
import posixpath
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
DOCS_CONFIG = REPO_ROOT / "site" / "docs" / "docs.json"
JST = timezone(timedelta(hours=9))

# 古さの区切り（日）。調べた日からこれ以上たつと、見直しどきとする
STALE_DAYS = 90
# さらにこれ以上たつと、古いとする
OLD_DAYS = 180
# ふりかえりの期間（日）と、1 つの一覧に出す件数の上限
RETRO_DAYS = 7
RETRO_LIMIT = 30
# ふりかえりの一覧で、たたまずに見せる件数
RETRO_VISIBLE = 8
# 推移を残す日数
HISTORY_DAYS = 180
# 推移の JSON として読む大きさの上限（バイト）
HISTORY_MAX_BYTES = 1_000_000
# 最後のメモとして出す文字数
NOTE_CHARS = 140
# 「autonomous」の課題（自動で進めている作業）を見分けるラベル
AUTONOMOUS_LABEL = "autonomous"

RESEARCHED_RE = re.compile(r"調べた日\s*[:：]\s*(\d{4})-(\d{2})-(\d{2})")
CHECKBOX_RE = re.compile(r"^\s*[-*+]\s+\[([ xX])\]\s", re.MULTILINE)
REFS_RE = re.compile(r"\b(?:refs?|close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s*#(\d+)", re.IGNORECASE)
INDEX_NAMES = ("README.md", "index.md")


# ---------------------------------------------------------------- 文書の古さ


@dataclass(frozen=True)
class DocInfo:
    """1 つの文書の、古さを決めるための情報。"""

    path: str  # リポジトリ直下からのパス
    title: str
    researched: date | None  # 文書に書いた「調べた日」
    updated: date | None  # Git の最後のコミットの日
    added: date | None = None  # Git で最初に足された日（ふりかえりの期間の分だけ読む）

    @property
    def basis(self) -> date | None:
        """古さを測る起点。調べた日があればそれ、無ければ Git の最終更新日。"""
        return self.researched or self.updated


def researched_date(text: str) -> date | None:
    """文書の中の最初の「調べた日: YYYY-MM-DD」を読む。無い・日付として正しくないときは None。"""
    m = RESEARCHED_RE.search(text)
    if not m:
        return None
    try:
        return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    except ValueError:
        return None


def title_of(text: str, fallback: str) -> str:
    """最初の `# ` の見出し。コードブロックの中は飛ばす。"""
    in_code = False
    for line in text.splitlines():
        if line.lstrip().startswith(("```", "~~~")):
            in_code = not in_code
            continue
        if not in_code and line.startswith("# "):
            return line[2:].strip() or fallback
    return fallback


def freshness(doc: DocInfo, today: date) -> tuple[str, int] | None:
    """起点（調べた日、無ければ最終更新日）からの区分（new・stale・old）と日数。どちらも無ければ None。"""
    if doc.basis is None:
        return None
    days = (today - doc.basis).days
    if days >= OLD_DAYS:
        return "old", days
    if days >= STALE_DAYS:
        return "stale", days
    return "new", days


def load_docs_config(path: Path = DOCS_CONFIG) -> tuple[list[str], list[str]]:
    """ドキュメントサイトと同じ対象（sections）と除外（exclude）を読む。"""
    data = json.loads(path.read_text(encoding="utf-8"))
    sections = [str(s["path"]) for s in data["sections"]]
    exclude = [str(p) for p in data.get("exclude", [])]
    return sections, exclude


def included(path: str, sections: list[str], exclude: list[str]) -> bool:
    """ドキュメントサイトに載る Markdown か。"""
    if not path.endswith(".md"):
        return False
    if not any(path == s or path.startswith(s + "/") for s in sections):
        return False
    return not any(fnmatch.fnmatch(path, p) for p in exclude)


def git(*args: str) -> str:
    # core.quotepath=false: 日本語のファイル名を「\346…」と引用符で囲まずに、そのまま出させる
    return subprocess.run(
        ["git", "-c", "core.quotepath=false", *args], cwd=REPO_ROOT, check=True, capture_output=True, text=True
    ).stdout


# 冒頭の案内（「> - **結論**: …」と、その続きの「>   …」）と空行のほかに、変わった行があるコミットだけに当たる。
# 案内を足しただけで、文書が新しくなったと数えないため。site/docs/build.py にも同じものがある
BODY_CHANGED = r"^([^>]|>$|>[^ ]|> [^- ]|> -[^ ]|> - [^*])"


def last_commit_dates(paths: list[str]) -> dict[str, date]:
    """ファイルごとの、本文が最後に変わったコミットの日。履歴が浅いと古い日が欠ける（そのときは None 扱い）。"""
    if not paths:
        return {}
    log = ("log", "--format=%x1e%cs", "--name-only", "--no-renames")
    # 後ろに足した 2 回目は、本文が変わったコミットが見つからない文書（空のファイルなど）のため
    out = git(*log, "-G", BODY_CHANGED, "--", *paths) + git(*log, "--", *paths)
    dates: dict[str, date] = {}
    for record in out.split("\x1e"):
        lines = [line for line in record.split("\n") if line]
        if lines:
            day, *names = lines
            for name in names:
                dates.setdefault(name, date.fromisoformat(day))
    return dates


def added_dates(paths: list[str], since: date) -> dict[str, date]:
    """since 以降に足されたファイルと、その日（いちばん古い足した日）。名前を変えただけのものは足したに数えない。"""
    if not paths:
        return {}
    out = git(
        "log", f"--since={since.isoformat()}", "--diff-filter=A", "--find-renames",
        "--format=%x1e%cs", "--name-only", "--", *paths,
    )
    dates: dict[str, date] = {}
    for record in out.split("\x1e"):
        lines = [line for line in record.split("\n") if line]
        if lines:
            day, *names = lines
            for name in names:
                dates[name] = date.fromisoformat(day)  # 新しい順に読むので、最後に入るのが最初に足した日
    return {k: v for k, v in dates.items() if v >= since}


def scan_docs(sections: list[str], exclude: list[str], today: date | None = None) -> list[DocInfo]:
    """リポジトリで追跡している文書を読む。"""
    files = [p for p in git("ls-files", "-z").split("\0") if p]
    paths = sorted(p for p in files if included(p, sections, exclude))
    updated = last_commit_dates(paths)
    added = added_dates(paths, (today or date.today()) - timedelta(days=RETRO_DAYS)) if paths else {}
    docs: list[DocInfo] = []
    for p in paths:
        text = (REPO_ROOT / p).read_text(encoding="utf-8", errors="replace")
        docs.append(DocInfo(p, title_of(text, p), researched_date(text), updated.get(p), added.get(p)))
    return docs


def docs_url(path: str) -> str:
    """ドキュメントサイトでの URL（このページの /inventory/status/ からの相対）。

    site/docs/build.py と同じく、README.md と index.md はフォルダの URL、ほかは拡張子を外す。
    """
    d, name = posixpath.split(path)
    slug = d if name in INDEX_NAMES else path[: -len(".md")]
    return "../docs/" + urllib.parse.quote(slug) + "/"


# ---------------------------------------------------------------- GitHub の課題と PR


@dataclass
class Item:
    """開いている課題か PR、または最近マージした PR の 1 件。"""

    number: int
    title: str
    url: str
    is_pr: bool
    labels: list[str] = field(default_factory=list)
    draft: bool = False
    created: date | None = None
    updated: date | None = None
    merged: date | None = None
    closed: date | None = None
    done: int = 0  # チェックリストの済んだ数
    total: int = 0  # チェックリストの項目の数
    refs: list[int] = field(default_factory=list)  # 本文の「Refs #N」などで指す番号


@dataclass(frozen=True)
class Note:
    """課題に付いた最後のコメントの要約。"""

    day: date | None
    text: str


@dataclass
class GitHubData:
    issues: list[Item] = field(default_factory=list)
    pulls: list[Item] = field(default_factory=list)
    merged: list[Item] = field(default_factory=list)  # ふりかえりの期間にマージした PR
    closed: list[Item] = field(default_factory=list)  # ふりかえりの期間に閉じた課題
    notes: dict[int, Note] = field(default_factory=dict)  # 課題の番号 → 最後のコメント
    error: str | None = None  # 取れなかったときの理由


def checklist(body: str) -> tuple[int, int]:
    """Markdown のチェックリスト（`- [ ]`・`- [x]`）の、済んだ数と全体の数。"""
    marks = CHECKBOX_RE.findall(body or "")
    return sum(1 for m in marks if m in "xX"), len(marks)


def refs(body: str) -> list[int]:
    """本文が指す課題の番号（Refs #N・Closes #N など）。重複は除き、出た順。"""
    seen: list[int] = []
    for m in REFS_RE.finditer(body or ""):
        n = int(m.group(1))
        if n not in seen:
            seen.append(n)
    return seen


def to_date(value: str | None) -> date | None:
    """GitHub の時刻（UTC の ISO 8601）を、日本時間の日付にする。"""
    if not value:
        return None
    return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(JST).date()


def item_from_api(raw: dict) -> Item:
    """issues API・pulls API の 1 件を Item にする。"""
    body = raw.get("body") or ""
    done, total = checklist(body)
    return Item(
        number=int(raw["number"]),
        title=str(raw.get("title") or ""),
        url=str(raw.get("html_url") or ""),
        is_pr="pull_request" in raw or "merged_at" in raw,
        labels=[str(label.get("name", "")) for label in raw.get("labels") or []],
        draft=bool(raw.get("draft")),
        created=to_date(raw.get("created_at")),
        updated=to_date(raw.get("updated_at")),
        merged=to_date(raw.get("merged_at")),
        closed=to_date(raw.get("closed_at")),
        done=done,
        total=total,
        refs=refs(body),
    )


def split_open(raw_items: list[dict]) -> tuple[list[Item], list[Item]]:
    """issues API の結果（課題と PR が混ざる）を、課題と PR に分ける。新しい番号から。"""
    items = sorted((item_from_api(r) for r in raw_items), key=lambda i: -i.number)
    return [i for i in items if not i.is_pr], [i for i in items if i.is_pr]


def recent_merged(raw_pulls: list[dict], today: date) -> list[Item]:
    """閉じた PR のうち、ふりかえりの期間にマージしたもの。マージの新しい順。"""
    since = today - timedelta(days=RETRO_DAYS)
    items = [item_from_api(r) for r in raw_pulls if r.get("merged_at")]
    items = [i for i in items if i.merged and i.merged >= since]
    items.sort(key=lambda i: (i.merged, i.number), reverse=True)
    return items[:RETRO_LIMIT]


def recent_closed(raw_items: list[dict], today: date) -> list[Item]:
    """閉じた課題（PR は除く）のうち、ふりかえりの期間に閉じたもの。閉じた新しい順。"""
    since = today - timedelta(days=RETRO_DAYS)
    items = [item_from_api(r) for r in raw_items if "pull_request" not in r]
    items = [i for i in items if i.closed and i.closed >= since]
    items.sort(key=lambda i: (i.closed, i.number), reverse=True)
    return items[:RETRO_LIMIT]


NEXT_HEADING_RE = re.compile(r"^#{1,6}\s*次にやること\s*$")
MD_NOISE_RE = re.compile(r"^(?:#{1,6}\s+|[-*+]\s+(?:\[[ xX]\]\s+)?|\d+\.\s+|>\s*)")


def summarize_comment(body: str, limit: int = NOTE_CHARS) -> str:
    """コメントを 1 行に縮める。「次にやること」の見出しがあればその下を、無ければ頭から。

    末尾の「---」から下（署名など）とコードブロックは読まない。Markdown の記号は外す。
    """
    lines = (body or "").replace("\r\n", "\n").split("\n")
    for idx, line in enumerate(lines):
        if line.strip() == "---":
            lines = lines[:idx]
            break
    start = 0
    for idx, line in enumerate(lines):
        if NEXT_HEADING_RE.match(line.strip()):
            start = idx + 1
            break
    picked: list[str] = []
    in_code = False
    for line in lines[start:]:
        stripped = line.strip()
        if stripped.startswith(("```", "~~~")):
            in_code = not in_code
            continue
        if in_code or not stripped:
            continue
        if start and stripped.startswith("#"):
            break  # 「次にやること」の節の終わり
        picked.append(MD_NOISE_RE.sub("", stripped).replace("`", "").replace("**", ""))
    text = " ".join(p for p in picked if p)
    return text if len(text) <= limit else text[: limit - 1] + "…"


def latest_notes(raw_comments: list[dict]) -> dict[int, Note]:
    """リポジトリ全体のコメントから、課題ごとの最後のコメントの要約を作る。"""
    latest: dict[int, tuple[str, dict]] = {}
    for c in raw_comments:
        m = re.search(r"/issues/(\d+)$", str(c.get("issue_url") or ""))
        if not m:
            continue
        n = int(m.group(1))
        created = str(c.get("created_at") or "")
        if n not in latest or created > latest[n][0]:
            latest[n] = (created, c)
    return {n: Note(to_date(t or None), summarize_comment(str(c.get("body") or ""))) for n, (t, c) in latest.items()}


def waiting_pulls(pulls: list[Item]) -> list[Item]:
    """持ち主の確認を待っている PR（開いていて下書きでないもの）。"""
    return [p for p in pulls if not p.draft]


def api_get(path: str, token: str | None) -> list[dict]:
    url = "https://api.github.com" + path
    headers = {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=20) as res:
        data = json.load(res)
    if not isinstance(data, list):
        raise ValueError("一覧ではない応答が返った")
    return data


def fetch_github(repo: str, token: str | None, today: date) -> GitHubData:
    """開いている課題と PR、ふりかえりの期間に閉じたもの、最近のコメントを読む。

    失敗しても例外にせず、理由を入れて返す。
    """
    since = (today - timedelta(days=RETRO_DAYS + 1)).isoformat() + "T00:00:00Z"
    try:
        opened = api_get(f"/repos/{repo}/issues?state=open&per_page=100", token)
        closed_pulls = api_get(f"/repos/{repo}/pulls?state=closed&sort=updated&direction=desc&per_page=50", token)
        closed_issues = api_get(f"/repos/{repo}/issues?state=closed&since={since}&per_page=100", token)
        comments = api_get(f"/repos/{repo}/issues/comments?sort=updated&direction=desc&per_page=100", token)
    except (urllib.error.URLError, TimeoutError, ValueError, OSError) as e:
        return GitHubData(error=f"GitHub から読めなかった（{type(e).__name__}）")
    issues, pulls = split_open(opened)
    return GitHubData(
        issues=issues,
        pulls=pulls,
        merged=recent_merged(closed_pulls, today),
        closed=recent_closed(closed_issues, today),
        notes=latest_notes(comments),
    )


# ---------------------------------------------------------------- 推移


METRICS = (
    ("issues", "開いている課題"),
    ("pulls", "開いている PR"),
    ("stale_docs", "見直しどきの文書"),
)


def valid_point(raw: object) -> dict | None:
    """推移の 1 日分として正しい形なら、使う項目だけにして返す。"""
    if not isinstance(raw, dict):
        return None
    try:
        day = date.fromisoformat(str(raw.get("date")))
    except ValueError:
        return None
    point: dict = {"date": day.isoformat()}
    for key, _ in METRICS:
        value = raw.get(key)
        if value is None:
            point[key] = None
        elif isinstance(value, int) and not isinstance(value, bool) and 0 <= value < 1_000_000:
            point[key] = value
        else:
            return None
    return point


def parse_history(text: str) -> list[dict]:
    """推移の JSON を読む。形の正しくない日は捨てる。全体が読めなければ例外。"""
    data = json.loads(text)
    if not isinstance(data, dict) or not isinstance(data.get("points"), list):
        raise ValueError("推移の JSON の形が違う")
    return [p for raw in data["points"] if (p := valid_point(raw)) is not None]


def load_history(url: str | None) -> tuple[list[dict], str | None]:
    """公開中の推移を読む。読めなければ空と理由を返す（ページは作る）。"""
    if not url:
        return [], None
    if not url.startswith("https://"):
        return [], "推移の URL が https ではないので読まなかった"
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    reason = ""
    # 一時的な失敗で推移を失わないよう、通信の失敗は 1 回だけやり直す
    for attempt in range(2):
        try:
            with urllib.request.urlopen(req, timeout=20) as res:
                body = res.read(HISTORY_MAX_BYTES + 1)
            if len(body) > HISTORY_MAX_BYTES:
                return [], "これまでの推移の JSON が大きすぎるので読まなかった"
            return parse_history(body.decode("utf-8")), None
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return [], None  # まだ一度も配信していない
            reason = f"HTTP {e.code}"
        except (ValueError, UnicodeDecodeError) as e:
            return [], f"これまでの推移を読めなかった（{type(e).__name__}）"
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            reason = type(e).__name__
        if attempt == 0:
            time.sleep(3)
    return [], f"これまでの推移を読めなかった（{reason}）"


def add_point(history: list[dict], point: dict, today: date) -> list[dict]:
    """今日の分を足す（同じ日があれば置き換える）。古い順に並べ、HISTORY_DAYS より前は捨てる。"""
    since = today - timedelta(days=HISTORY_DAYS - 1)
    by_day = {p["date"]: p for p in history}
    by_day[point["date"]] = point
    kept = [p for d_, p in sorted(by_day.items()) if since <= date.fromisoformat(d_) <= today]
    return kept


# ---------------------------------------------------------------- HTML


def esc(text: object) -> str:
    return html.escape(str(text), quote=True)


def fmt(d: date | None) -> str:
    return d.isoformat() if d else "—"


def link(url: str, text: str) -> str:
    """https の URL と、このサイトの中の相対 URL だけをリンクにする。"""
    if url.startswith("https://") or url.startswith("../"):
        return f'<a href="{esc(url)}">{esc(text)}</a>'
    return esc(text)


def progress(done: int, total: int) -> str:
    if total == 0:
        return '<span class="muted">チェックリストなし</span>'
    pct = round(done * 100 / total)
    return (
        f'<span class="bar" role="img" aria-label="{done} / {total} 済み">'
        f'<span style="width:{pct}%"></span></span> {done} / {total}'
    )


def render_issue(item: Item, waiting: list[Item] | None = None, note: Note | None = None) -> str:
    meta = [f"#{item.number}", f"更新 {fmt(item.updated)}"]
    extra = ""
    if AUTONOMOUS_LABEL in item.labels:
        extra = f'<div class="progress">{progress(item.done, item.total)}</div>'
        if waiting:
            prs = "、".join(link(p.url, f"#{p.number} {p.title}") for p in waiting)
            extra += f'<div class="waiting"><span class="tag stale">確認待ち</span> {prs}</div>'
        if note and note.text:
            extra += f'<div class="note-line"><span class="muted">最後のメモ（{esc(fmt(note.day))}）</span> {esc(note.text)}</div>'
    return f'<li>{link(item.url, item.title)}<div class="meta">{esc(" ・ ".join(meta))}</div>{extra}</li>'


def render_pr(item: Item, today: date, issue_titles: dict[int, str]) -> str:
    meta = [f"#{item.number}"]
    if item.draft:
        meta.append("下書き")
    if item.created:
        days = (today - item.created).days
        meta.append("今日作成" if days <= 0 else f"{days} 日前に作成")
    tag = "" if item.draft else '<span class="tag stale">確認待ち</span> '
    refs_html = ""
    named = [n for n in item.refs if n in issue_titles]
    if named:
        refs_html = '<div class="meta">課題: ' + "、".join(f"#{n} {esc(issue_titles[n])}" for n in named) + "</div>"
    return f'<li>{tag}{link(item.url, item.title)}<div class="meta">{esc(" ・ ".join(meta))}</div>{refs_html}</li>'


def render_merged(item: Item) -> str:
    return f'<li>{link(item.url, item.title)}<div class="meta">{esc(f"#{item.number} ・ {fmt(item.merged)} にマージ")}</div></li>'


def render_closed(item: Item) -> str:
    return f'<li>{link(item.url, item.title)}<div class="meta">{esc(f"#{item.number} ・ {fmt(item.closed)} に閉じた")}</div></li>'


def render_added(doc: DocInfo) -> str:
    return f'<li>{link(docs_url(doc.path), doc.title)}<div class="meta">{esc(f"{fmt(doc.added)} に追加 ・ {doc.path}")}</div></li>'


LABELS = {"old": "古い", "stale": "見直しどき", "new": "新しい"}


def render_doc(doc: DocInfo, kind: str, days: int) -> str:
    if doc.researched:
        meta = f"調べた日 {fmt(doc.researched)}（{days} 日前） ・ 更新 {fmt(doc.updated)}"
    else:
        meta = f"調べた日なし ・ 最終更新 {fmt(doc.updated)}（{days} 日前）"
    return (
        f'<li><span class="tag {kind}">{LABELS[kind]}</span> {link(docs_url(doc.path), doc.title)}'
        f'<div class="meta">{esc(meta)}</div></li>'
    )


def sparkline(points: list[dict], key: str, label: str) -> str:
    """1 つの数の推移を、外部のライブラリを使わない小さな SVG の線にする。点ごとに値の吹き出し（title）を付ける。"""
    values = [(date.fromisoformat(p["date"]), p[key]) for p in points if p.get(key) is not None]
    if not values:
        return f'<figure class="spark"><figcaption>{esc(label)}</figcaption><p class="muted">まだ記録がありません</p></figure>'
    last_day, last = values[-1]
    width, height, pad = 300, 64, 6
    first_day = values[0][0]
    span = max((last_day - first_day).days, 1)
    top = max(max(v for _, v in values), 1)

    def xy(day: date, value: int) -> tuple[float, float]:
        x = pad + (width - 2 * pad) * ((day - first_day).days / span) if len(values) > 1 else width - pad
        y = height - pad - (height - 2 * pad) * (value / top)
        return round(x, 1), round(y, 1)

    coords = [xy(dd, v) for dd, v in values]
    marks = []
    for (dd, v), (x, y) in zip(values, coords):
        tip = f"<title>{esc(dd.isoformat())}: {v}</title>"
        # 当たり判定は印より大きく（透明の円）、見える印は最後の点だけ
        marks.append(f'<circle class="hit" cx="{x}" cy="{y}" r="10">{tip}</circle>')
    line = ""
    if len(coords) > 1:
        line = '<polyline class="line" points="' + " ".join(f"{x},{y}" for x, y in coords) + '"/>'
    lx, ly = coords[-1]
    diff = ""
    if len(values) > 1:
        delta = last - values[-2][1]
        diff = "（前回と同じ）" if delta == 0 else f"（前回から {delta:+d}）"
    days_note = f"{fmt(first_day)} 〜 {fmt(last_day)}" if len(values) > 1 else "記録は今日の 1 日分だけ（あすから線になる）"
    return (
        f'<figure class="spark"><figcaption>{esc(label)} <strong>{last}</strong>'
        f'<span class="muted">{esc(diff)}</span></figcaption>'
        f'<svg viewBox="0 0 {width} {height}" role="img" aria-label="{esc(label)}の推移。最新は {last}">'
        f'<line class="base" x1="{pad}" y1="{height - pad}" x2="{width - pad}" y2="{height - pad}"/>'
        f'{line}<circle class="dot" cx="{lx}" cy="{ly}" r="4"/>{"".join(marks)}</svg>'
        f'<div class="muted range">{esc(days_note)}</div></figure>'
    )


def render_history(points: list[dict], today: date, note: str | None) -> str:
    """推移の欄。小さなグラフを並べ、下に表（たたむ）を付ける。"""
    charts = "".join(sparkline(points, key, label) for key, label in METRICS)
    rows = "".join(
        "<tr><td>" + esc(p["date"]) + "</td>"
        + "".join(f'<td class="num">{esc("—" if p.get(k) is None else p[k])}</td>' for k, _ in METRICS)
        + "</tr>"
        for p in reversed(points)
    )
    head = "".join(f"<th>{esc(label)}</th>" for _, label in METRICS)
    table = (
        f"<details><summary>表で見る（{len(points)} 日分）</summary>"
        f'<div class="table-wrap"><table><thead><tr><th>日付</th>{head}</tr></thead><tbody>{rows}</tbody></table></div></details>'
    )
    warn = f'<p class="note">{esc(note)}。今日の分から貯め直している。</p>' if note else ""
    return f'<section><h2>推移</h2>{warn}<div class="sparks">{charts}</div>{table}</section>'


def subsection(title: str, items: list[str], empty: str, visible: int = RETRO_VISIBLE) -> str:
    """ふりかえりの小見出しと一覧。visible 件より多い分はたたむ。"""
    if not items:
        body = f'<p class="muted">{esc(empty)}</p>'
    else:
        body = "<ul>" + "".join(items[:visible]) + "</ul>"
        rest = items[visible:]
        if rest:
            body += f"<details><summary>ほか {len(rest)} 件を開く</summary><ul>{''.join(rest)}</ul></details>"
    return f"<h3>{esc(title)}（{len(items)}{'+' if len(items) >= RETRO_LIMIT else ''}）</h3>{body}"


def section(title: str, items: list[str], empty: str, folded: bool = False) -> str:
    """見出しと一覧。folded なら一覧をたたむ（件数だけ見せる）。"""
    if not items:
        body = f'<p class="muted">{esc(empty)}</p>'
    elif folded:
        body = f"<details><summary>{len(items)} 件を開く</summary><ul>{''.join(items)}</ul></details>"
    else:
        body = "<ul>" + "".join(items) + "</ul>"
    return f"<section><h2>{esc(title)}</h2>{body}</section>"


def summary_card(label: str, value: object) -> str:
    return f'<div class="card"><div class="value">{esc(value)}</div><div class="label">{esc(label)}</div></div>'


CSS = """
:root{color-scheme:light dark;--fg:#1f2328;--muted:#59636e;--bg:#fff;--line:#d1d9e0;--accent:#0969da;
--old:#cf222e;--stale:#9a6700;--new:#1a7f37;--bar:#e6eaef}
@media (prefers-color-scheme:dark){:root{--fg:#e6edf3;--muted:#9198a1;--bg:#0d1117;--line:#3d444d;
--accent:#4493f8;--old:#f85149;--stale:#d29922;--new:#3fb950;--bar:#262c36}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.7 system-ui,-apple-system,"Hiragino Sans",
"Noto Sans JP",sans-serif}
main{max-width:46rem;margin:0 auto;padding:1rem}
h1{font-size:1.5rem;margin:.5rem 0}
h2{font-size:1.15rem;margin:2rem 0 .5rem;padding-bottom:.25rem;border-bottom:1px solid var(--line)}
a{color:var(--accent)}
ul{list-style:none;margin:0;padding:0}
li{padding:.6rem 0;border-bottom:1px solid var(--line)}
.meta,.muted{color:var(--muted);font-size:.875rem}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.5rem;margin:1rem 0}
.card{border:1px solid var(--line);border-radius:8px;padding:.6rem .8rem}
.card .value{font-size:1.5rem;font-weight:600}
.card .label{color:var(--muted);font-size:.8rem}
.bar{display:inline-block;width:8rem;height:.5rem;border-radius:4px;background:var(--bar);vertical-align:middle;
overflow:hidden}
.bar span{display:block;height:100%;background:var(--new)}
.progress{font-size:.875rem;margin-top:.2rem}
.tag{display:inline-block;font-size:.75rem;padding:0 .4rem;border-radius:4px;border:1px solid currentColor}
.tag.old{color:var(--old)}.tag.stale{color:var(--stale)}.tag.new{color:var(--new)}
.note{border-left:3px solid var(--stale);padding:.2rem .8rem;margin:1rem 0}
summary{cursor:pointer;color:var(--accent);padding:.4rem 0}
h3{font-size:1rem;margin:1.2rem 0 .2rem}
.waiting,.note-line{font-size:.875rem;margin-top:.2rem;overflow-wrap:anywhere}
.sparks{display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:.5rem}
.spark{margin:0;border:1px solid var(--line);border-radius:8px;padding:.5rem .7rem}
.spark figcaption{font-size:.875rem}
.spark figcaption strong{font-size:1.25rem;margin:0 .3rem}
.spark svg{display:block;width:100%;height:4rem;margin-top:.2rem}
.spark .line{fill:none;stroke:var(--accent);stroke-width:2;stroke-linejoin:round;stroke-linecap:round;
vector-effect:non-scaling-stroke}
.spark .base{stroke:var(--line);stroke-width:1;vector-effect:non-scaling-stroke}
.spark .dot{fill:var(--accent);stroke:var(--bg);stroke-width:2;vector-effect:non-scaling-stroke}
.spark .hit{fill:transparent}
.spark .range{font-size:.75rem}
.table-wrap{overflow-x:auto}
table{border-collapse:collapse;font-size:.875rem;width:100%}
th,td{border-bottom:1px solid var(--line);padding:.3rem .5rem;text-align:left;white-space:nowrap}
td.num{text-align:right;font-variant-numeric:tabular-nums}
footer{margin:2rem 0;color:var(--muted);font-size:.8rem}
"""


def metrics_point(today: date, gh: GitHubData | None, stale_docs: int) -> dict:
    """今日の数（推移の 1 日分）。GitHub を読めなかった項目は None。"""
    ok = gh is not None and not gh.error
    return {
        "date": today.isoformat(),
        "issues": len(gh.issues) if ok and gh else None,
        "pulls": len(gh.pulls) if ok and gh else None,
        "stale_docs": stale_docs,
    }


def render(
    docs: list[DocInfo],
    gh: GitHubData | None,
    today: date,
    generated: datetime,
    repo: str,
    commit: str | None = None,
    history: list[dict] | None = None,
    history_note: str | None = None,
) -> str:
    """ページ全体の HTML。history を渡さなければ、今日の 1 日分だけで推移を描く。"""
    rated = [(d, f) for d in docs if (f := freshness(d, today)) is not None]
    # 古い順（日数の多い順）。同じ日数ならパスの順
    rated.sort(key=lambda x: (-x[1][1], x[0].path))
    needs_review = [(d, f) for d, f in rated if f[0] != "new"]
    no_date = sum(1 for d in docs if d.researched is None)
    unknown = len(docs) - len(rated)
    if history is None:
        history = [metrics_point(today, gh, len(needs_review))]
    retro_since = today - timedelta(days=RETRO_DAYS)
    added = sorted((d for d in docs if d.added and d.added >= retro_since), key=lambda d: (d.added, d.path), reverse=True)

    cards = []
    parts = []
    if gh is None:
        parts.append('<p class="note">GitHub は読まずに作った（--offline）。</p>')
    elif gh.error:
        parts.append(f'<p class="note">{esc(gh.error)}。課題と PR の欄は空になっている。</p>')
    ok = gh is not None and not gh.error
    if gh is not None and ok:
        waiting_refs = {n for p in waiting_pulls(gh.pulls) for n in p.refs}
        # 確認を待っている PR のある作業を先に。あとは更新の新しい順
        autonomous = sorted(
            (i for i in gh.issues if AUTONOMOUS_LABEL in i.labels),
            key=lambda i: (i.number not in waiting_refs, -(i.updated or date.min).toordinal(), -i.number),
        )
        others = [i for i in gh.issues if AUTONOMOUS_LABEL not in i.labels]
        titles = {i.number: i.title for i in gh.issues}
        waiting = waiting_pulls(gh.pulls)
        cards += [
            summary_card("確認待ちの PR", len(waiting)),
            summary_card("開いている課題", len(gh.issues)),
        ]
    cards.append(summary_card(f"見直しどきの文書（{STALE_DAYS} 日以上）", len(needs_review)))
    parts.append(render_history(history, today, history_note))
    if gh is not None and ok:
        parts.append(
            section(
                "自動で進めている作業",
                [
                    render_issue(i, [p for p in waiting if i.number in p.refs], gh.notes.get(i.number))
                    for i in autonomous
                ],
                "ありません",
            )
        )
        parts.append(section("開いている PR", [render_pr(p, today, titles) for p in gh.pulls], "ありません"))
    retro = []
    if gh is not None and ok:
        retro.append(subsection("マージした PR", [render_merged(p) for p in gh.merged], "ありません"))
        retro.append(subsection("閉じた課題", [render_closed(i) for i in gh.closed], "ありません"))
    retro.append(subsection("足した文書", [render_added(d) for d in added[:RETRO_LIMIT]], "ありません"))
    parts.append(
        f"<section><h2>この {RETRO_DAYS} 日のふりかえり</h2>"
        f'<p class="muted">{esc(fmt(retro_since))} から {esc(fmt(today))} まで</p>{"".join(retro)}</section>'
    )
    if gh is not None and ok:
        parts.append(section("ほかの開いている課題", [render_issue(i) for i in others], "ありません"))
    parts.append(
        section(
            "見直しどきの文書",
            [render_doc(d, k, n) for d, (k, n) in needs_review],
            f"調べた日（無ければ最終更新日）から {STALE_DAYS} 日以上たった文書はありません",
        )
    )
    parts.append(
        section(
            "そのほかの文書",
            [render_doc(d, k, n) for d, (k, n) in rated if k == "new"],
            "ありません",
            folded=True,
        )
    )

    footer = [f"{generated.astimezone(JST):%Y-%m-%d %H:%M} 時点（日本時間）"]
    if commit:
        footer.append(f"コミット {commit[:7]}")
    footer.append(f"「調べた日」の無い文書 {no_date} 件は最終更新日で測った")
    if unknown:
        footer.append(f"日付の分からない文書 {unknown} 件は数えていない")
    repo_link = link(f"https://github.com/{repo}", repo)

    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>リポジトリの様子</title>
<style>{CSS}</style>
</head>
<body>
<main>
<h1>リポジトリの様子</h1>
<p class="muted">{repo_link} の課題・PR・文書の古さを 1 枚にまとめたページ。main に push したときと毎朝作り直す。</p>
<div class="cards">{"".join(cards)}</div>
{"".join(parts)}
<footer>{esc(" ・ ".join(footer))}</footer>
</main>
</body>
</html>
"""


# ---------------------------------------------------------------- 入口


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="リポジトリの様子のページを作る")
    parser.add_argument("--out", required=True, help="出力先のフォルダ（中に index.html を作る）")
    parser.add_argument("--repo", default=os.environ.get("GITHUB_REPOSITORY", "p-ota-q/inventory"))
    parser.add_argument("--offline", action="store_true", help="GitHub を読まない")
    parser.add_argument(
        "--history-url",
        default=os.environ.get("STATUS_HISTORY_URL") or None,
        help="これまでの推移（公開中の history.json）の https の URL。無ければ今日の分から始める",
    )
    parser.add_argument("--today", help="今日の日付（YYYY-MM-DD）。テスト用")
    args = parser.parse_args(argv)

    now = datetime.now(JST)
    today = date.fromisoformat(args.today) if args.today else now.date()
    sections, exclude = load_docs_config()
    docs = scan_docs(sections, exclude, today)
    gh = None if args.offline else fetch_github(args.repo, os.environ.get("GITHUB_TOKEN") or None, today)
    if gh is not None and gh.error:
        print(f"dashboard.py: {gh.error}", file=sys.stderr)

    stale = sum(1 for d in docs if (f := freshness(d, today)) is not None and f[0] != "new")
    past, history_note = ([], None) if args.offline else load_history(args.history_url)
    if history_note:
        print(f"dashboard.py: {history_note}", file=sys.stderr)
    history = add_point(past, metrics_point(today, gh, stale), today)

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    page = render(docs, gh, today, now, args.repo, os.environ.get("GITHUB_SHA"), history, history_note)
    (out / "index.html").write_text(page, encoding="utf-8")
    payload = {"generated": now.isoformat(timespec="seconds"), "points": history}
    (out / "history.json").write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"dashboard.py: 文書 {len(docs)} 件・推移 {len(history)} 日分 → {out / 'index.html'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
