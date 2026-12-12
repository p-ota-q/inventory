#!/usr/bin/env python3
"""リポジトリの様子を 1 枚の静的な HTML にまとめる。

見せるもの:
    - 開いている課題と PR（autonomous の課題は、チェックリストの進み具合も）
    - 最近マージした PR
    - 文書の古さ（「調べた日: YYYY-MM-DD」から何日たったか）

GitHub の API は、環境変数 GITHUB_TOKEN があればそれで、なければトークンなしで読む。
読むのは公開の情報だけ。取れなかったときは、その欄に理由を書いてページは作る。
Python の標準ライブラリだけで動く。

使い方（リポジトリ直下で）:
    python3 lab/python/repo-dashboard/dashboard.py --out /tmp/status
    python3 lab/python/repo-dashboard/dashboard.py --out /tmp/status --offline  # GitHub を読まない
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
# 最近マージした PR として出す期間（日）と件数
RECENT_MERGED_DAYS = 14
RECENT_MERGED_LIMIT = 10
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
    """調べた日からの日数と、区分（new・stale・old）。調べた日が無ければ None。"""
    if doc.researched is None:
        return None
    days = (today - doc.researched).days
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
    return subprocess.run(
        ["git", *args], cwd=REPO_ROOT, check=True, capture_output=True, text=True
    ).stdout


def last_commit_dates(paths: list[str]) -> dict[str, date]:
    """ファイルごとの最後のコミットの日。履歴が浅いと古い日が欠ける（そのときは None 扱い）。"""
    if not paths:
        return {}
    out = git("log", "--format=%x1e%cs", "--name-only", "--no-renames", "--", *paths)
    dates: dict[str, date] = {}
    for record in out.split("\x1e"):
        lines = [line for line in record.split("\n") if line]
        if lines:
            day, *names = lines
            for name in names:
                dates.setdefault(name, date.fromisoformat(day))
    return dates


def scan_docs(sections: list[str], exclude: list[str]) -> list[DocInfo]:
    """リポジトリで追跡している文書を読む。"""
    files = [p for p in git("ls-files", "-z").split("\0") if p]
    paths = sorted(p for p in files if included(p, sections, exclude))
    updated = last_commit_dates(paths)
    docs: list[DocInfo] = []
    for p in paths:
        text = (REPO_ROOT / p).read_text(encoding="utf-8", errors="replace")
        docs.append(DocInfo(p, title_of(text, p), researched_date(text), updated.get(p)))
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
    done: int = 0  # チェックリストの済んだ数
    total: int = 0  # チェックリストの項目の数
    refs: list[int] = field(default_factory=list)  # 本文の「Refs #N」などで指す番号


@dataclass
class GitHubData:
    issues: list[Item] = field(default_factory=list)
    pulls: list[Item] = field(default_factory=list)
    merged: list[Item] = field(default_factory=list)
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
        done=done,
        total=total,
        refs=refs(body),
    )


def split_open(raw_items: list[dict]) -> tuple[list[Item], list[Item]]:
    """issues API の結果（課題と PR が混ざる）を、課題と PR に分ける。新しい番号から。"""
    items = sorted((item_from_api(r) for r in raw_items), key=lambda i: -i.number)
    return [i for i in items if not i.is_pr], [i for i in items if i.is_pr]


def recent_merged(raw_pulls: list[dict], today: date) -> list[Item]:
    """閉じた PR のうち、最近マージしたもの。マージの新しい順。"""
    since = today - timedelta(days=RECENT_MERGED_DAYS)
    items = [item_from_api(r) for r in raw_pulls if r.get("merged_at")]
    items = [i for i in items if i.merged and i.merged >= since]
    items.sort(key=lambda i: (i.merged, i.number), reverse=True)
    return items[:RECENT_MERGED_LIMIT]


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
    """開いている課題と PR、最近マージした PR を読む。失敗しても例外にせず、理由を入れて返す。"""
    try:
        opened = api_get(f"/repos/{repo}/issues?state=open&per_page=100", token)
        closed = api_get(f"/repos/{repo}/pulls?state=closed&sort=updated&direction=desc&per_page=50", token)
    except (urllib.error.URLError, TimeoutError, ValueError, OSError) as e:
        return GitHubData(error=f"GitHub から読めなかった（{type(e).__name__}）")
    issues, pulls = split_open(opened)
    return GitHubData(issues=issues, pulls=pulls, merged=recent_merged(closed, today))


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


def render_issue(item: Item) -> str:
    meta = [f"#{item.number}", f"更新 {fmt(item.updated)}"]
    extra = ""
    if AUTONOMOUS_LABEL in item.labels:
        extra = f'<div class="progress">{progress(item.done, item.total)}</div>'
    return f'<li>{link(item.url, item.title)}<div class="meta">{esc(" ・ ".join(meta))}</div>{extra}</li>'


def render_pr(item: Item, today: date, issue_titles: dict[int, str]) -> str:
    meta = [f"#{item.number}"]
    if item.draft:
        meta.append("下書き")
    if item.created:
        days = (today - item.created).days
        meta.append("今日作成" if days <= 0 else f"{days} 日前に作成")
    refs_html = ""
    named = [n for n in item.refs if n in issue_titles]
    if named:
        refs_html = '<div class="meta">課題: ' + "、".join(f"#{n} {esc(issue_titles[n])}" for n in named) + "</div>"
    return f'<li>{link(item.url, item.title)}<div class="meta">{esc(" ・ ".join(meta))}</div>{refs_html}</li>'


def render_merged(item: Item) -> str:
    return f'<li>{link(item.url, item.title)}<div class="meta">{esc(f"#{item.number} ・ {fmt(item.merged)} にマージ")}</div></li>'


LABELS = {"old": "古い", "stale": "見直しどき", "new": "新しい"}


def render_doc(doc: DocInfo, kind: str, days: int) -> str:
    meta = f"調べた日 {fmt(doc.researched)}（{days} 日前） ・ 更新 {fmt(doc.updated)}"
    return (
        f'<li><span class="tag {kind}">{LABELS[kind]}</span> {link(docs_url(doc.path), doc.title)}'
        f'<div class="meta">{esc(meta)}</div></li>'
    )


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
footer{margin:2rem 0;color:var(--muted);font-size:.8rem}
"""


def render(
    docs: list[DocInfo],
    gh: GitHubData | None,
    today: date,
    generated: datetime,
    repo: str,
    commit: str | None = None,
) -> str:
    """ページ全体の HTML。"""
    rated = [(d, f) for d in docs if (f := freshness(d, today)) is not None]
    # 古い順（日数の多い順）。同じ日数ならパスの順
    rated.sort(key=lambda x: (-x[1][1], x[0].path))
    needs_review = [(d, f) for d, f in rated if f[0] != "new"]
    no_date = len(docs) - len(rated)

    cards = []
    parts = []
    if gh is None:
        parts.append('<p class="note">GitHub は読まずに作った（--offline）。</p>')
    elif gh.error:
        parts.append(f'<p class="note">{esc(gh.error)}。課題と PR の欄は空になっている。</p>')
    if gh is not None and not gh.error:
        autonomous = [i for i in gh.issues if AUTONOMOUS_LABEL in i.labels]
        others = [i for i in gh.issues if AUTONOMOUS_LABEL not in i.labels]
        titles = {i.number: i.title for i in gh.issues}
        cards += [summary_card("開いている課題", len(gh.issues)), summary_card("開いている PR", len(gh.pulls))]
        parts.append(section("自動で進めている作業", [render_issue(i) for i in autonomous], "ありません"))
        parts.append(
            section("開いている PR", [render_pr(p, today, titles) for p in gh.pulls], "ありません")
        )
        parts.append(section("ほかの開いている課題", [render_issue(i) for i in others], "ありません"))
        parts.append(
            section(
                f"最近マージした PR（{RECENT_MERGED_DAYS} 日以内）",
                [render_merged(p) for p in gh.merged],
                "ありません",
            )
        )
    cards.append(summary_card(f"見直しどきの文書（{STALE_DAYS} 日以上）", len(needs_review)))
    parts.append(
        section(
            "見直しどきの文書",
            [render_doc(d, k, n) for d, (k, n) in needs_review],
            f"調べた日から {STALE_DAYS} 日以上たった文書はありません",
        )
    )
    parts.append(
        section(
            "そのほかの調べた日のある文書",
            [render_doc(d, k, n) for d, (k, n) in rated if k == "new"],
            "ありません",
            folded=True,
        )
    )

    footer = [f"{generated.astimezone(JST):%Y-%m-%d %H:%M} 時点（日本時間）"]
    if commit:
        footer.append(f"コミット {commit[:7]}")
    footer.append(f"「調べた日」の無い文書 {no_date} 件は数えていない")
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
    parser.add_argument("--today", help="今日の日付（YYYY-MM-DD）。テスト用")
    args = parser.parse_args(argv)

    now = datetime.now(JST)
    today = date.fromisoformat(args.today) if args.today else now.date()
    sections, exclude = load_docs_config()
    docs = scan_docs(sections, exclude)
    gh = None if args.offline else fetch_github(args.repo, os.environ.get("GITHUB_TOKEN") or None, today)
    if gh is not None and gh.error:
        print(f"dashboard.py: {gh.error}", file=sys.stderr)

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    page = render(docs, gh, today, now, args.repo, os.environ.get("GITHUB_SHA"))
    (out / "index.html").write_text(page, encoding="utf-8")
    print(f"dashboard.py: 文書 {len(docs)} 件 → {out / 'index.html'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
