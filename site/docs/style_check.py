"""Markdown が「notes の書き方」（notes/writing-guide.md）の目安から外れている所を挙げる。

目安のうち、機械で数えられるもの（行・セル・見出しの長さ、表の列の数、リストの入れ子の深さなど）だけを見る。
既定では知らせるだけで、失敗にしない（終了コードは 0）。`--strict` のときだけ、見つかれば 1 で終わる。
ただしコードの行の長さは、折れないこともあるので `--strict` でも知らせるだけにする。

実行（リポジトリ直下で）:
    python3 site/docs/style_check.py notes/testing/README.md   # ファイルを指定して、外れている所を全部出す
    python3 site/docs/style_check.py --summary notes           # フォルダの中を数えて、件数だけ出す

フォルダを渡したときは、サイトに載せないファイル（docs.json の exclude。CLAUDE.md・skills/ など）を飛ばす。
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import os
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

# 知らせる境目。書き方の目安（notes/writing-guide.md）より少しゆるくして、はっきり外れたものだけを拾う
LIMITS = {
    'line': 120,  # 本文の 1 行の字数
    'cell': 50,  # 表の 1 セルの字数
    'columns': 5,  # 表の列の数（これ以上で知らせる）
    'heading': 30,  # 見出しの字数
    'depth': 3,  # リストの入れ子の段（これ以上で知らせる）
    'code': 100,  # コードの 1 行の字数
    'matrix': 12,  # 列の多い表でも、2 列目からのセルがこの字数までなら比較の表として認める
}

RULES = {
    'line-length': '1 行が長い',
    'multi-sentence': '1 行に 2 文以上ある',
    'list-depth': 'リストの入れ子が深い',
    'table-columns': '表の列が多い',
    'table-cell': '表のセルが長い',
    'heading-length': '見出しが長い',
    'code-lang': 'コードに言語名がない',
    'code-length': 'コードの 1 行が長い',
    'bare-url': 'URL をそのまま書いている',
}

# 折れないこともあるので、知らせるだけにして --strict でも失敗にしないもの
ADVISORY = {'code-length'}

FENCE = re.compile(r'^(\s*)(`{3,}|~{3,})\s*([^`\s]*)')
LIST_ITEM = re.compile(r'^(\s*)([-*+]|\d{1,9}[.)])( +|$)')
HEADING = re.compile(r'^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$')
# 親の README の「### aws/ — AWS での実装」はサイトがフォルダの呼び名に使う形なので、長さを見ない
FOLDER_HEADING = re.compile(r'^\S+/ — ')
LINK = re.compile(r'!?\[([^\]]*)\]\([^)]*\)')
AUTOLINK = re.compile(r'<https?://[^>]+>')
CODE_SPAN = re.compile(r'(`+)(.+?)\1')
BARE_URL = re.compile(r'https?://[^\s)>\]|]+')
OPEN = '（「『([［【〔'
CLOSE = '）」』)]］】〕'


def sentence_breaks(text: str) -> list[int]:
    """文の区切り（「。」と、それを閉じる記号のあと）の位置。かっこ・かぎかっこ・強調・コードの中は数えない。"""
    breaks: list[int] = []
    depth = 0
    bold = False
    ticks = ''
    i = 0
    n = len(text)
    while i < n:
        if text[i] == '`':
            j = i
            while j < n and text[j] == '`':
                j += 1
            run = text[i:j]
            if not ticks and text.find(run, j) != -1:
                ticks = run
            elif run == ticks:
                ticks = ''
            i = j
            continue
        if ticks:
            i += 1
            continue
        if text.startswith('**', i):
            bold = not bold
            i += 2
            continue
        ch = text[i]
        if ch in OPEN:
            depth += 1
        elif ch in CLOSE:
            depth = max(0, depth - 1)
        elif ch == '。' and not (i > 0 and text[i - 1] in OPEN):  # 「（。）」は句点という字そのもの
            # 句点のすぐあとの閉じかっこ・強調の終わり（「（…。）」「**…。**」）は句点の側に含める
            j = i + 1
            d, b = depth, bold
            while j < n:
                if b and text.startswith('**', j):
                    b = False
                    j += 2
                elif d > 0 and text[j] in CLOSE:
                    d -= 1
                    j += 1
                else:
                    break
            if d == 0 and not b and text[j:].strip():
                breaks.append(j)
        i += 1
    return breaks


@dataclass(frozen=True)
class Finding:
    path: str
    line: int
    rule: str
    detail: str

    def __str__(self) -> str:
        return f'{self.path}:{self.line}: [{self.rule}] {RULES[self.rule]}{self.detail}'


def visible(text: str) -> str:
    """読む人に見える字だけにする（リンクの URL・強調の記号を除く）。"""
    text = LINK.sub(r'\1', text)
    text = AUTOLINK.sub('URL', text)
    return re.sub(r'\*\*|__', '', text).strip()


def split_cells(row: str) -> list[str]:
    row = row.strip()
    if row.startswith('|'):
        row = row[1:]
    if row.endswith('|') and not row.endswith('\\|'):
        row = row[:-1]
    return [c.strip() for c in re.split(r'(?<!\\)\|', row)]


def check_text(path: str, text: str) -> list[Finding]:
    found: list[Finding] = []

    def add(line: int, rule: str, detail: str = '') -> None:
        found.append(Finding(path, line, rule, detail))

    lines = text.split('\n')
    fence: str | None = None
    fence_lang = ''
    in_comment = False
    # リストの入れ子: 開いている項目の、中身が始まる字下げの位置
    list_stack: list[int] = []
    start = 0
    if lines and lines[0].strip() == '---':  # front matter は見ない
        for i in range(1, len(lines)):
            if lines[i].strip() == '---':
                start = i + 1
                break

    for i in range(start, len(lines)):
        raw = lines[i]
        no = i + 1
        s = raw.strip()

        m = FENCE.match(raw)
        if fence is None and m:
            fence = m.group(2)
            fence_lang = m.group(3)
            if not fence_lang:
                add(no, 'code-lang')
            continue
        if fence is not None:
            if s.startswith(fence[0] * len(fence)) and not s.strip(fence[0]):
                fence = None
            elif fence_lang != 'mermaid' and len(raw.rstrip()) > LIMITS['code']:
                add(no, 'code-length', f'（{len(raw.rstrip())} 字）')
            continue

        if in_comment:
            in_comment = '-->' not in s
            continue
        if s.startswith('<!--'):
            in_comment = '-->' not in s
            continue

        if not s:
            continue
        indent = len(raw) - len(raw.lstrip(' '))

        h = HEADING.match(raw)
        if h:
            list_stack.clear()
            title = visible(h.group(2))
            if not FOLDER_HEADING.match(title) and len(title) > LIMITS['heading']:
                add(no, 'heading-length', f'（{len(title)} 字）')
            continue

        if s.startswith('|'):
            cells = split_cells(s)
            if re.fullmatch(r'[\s|:\-]+', s):
                if len(cells) >= LIMITS['columns']:
                    body = []
                    for row in lines[i + 1:]:
                        if not row.strip().startswith('|'):
                            break
                        body += split_cells(row)[1:]
                    if any(len(visible(c)) > LIMITS['matrix'] for c in body):
                        add(no, 'table-columns', f'（{len(cells)} 列）')
                continue
            for cell in cells:
                if len(visible(cell)) > LIMITS['cell']:
                    add(no, 'table-cell', f'（{len(visible(cell))} 字）')
                    break
            continue

        body = s
        li = LIST_ITEM.match(raw)
        if li:
            while list_stack and indent < list_stack[-1]:
                list_stack.pop()
            list_stack.append(indent + len(li.group(2)) + max(len(li.group(3)), 1))
            if len(list_stack) >= LIMITS['depth']:
                add(no, 'list-depth', f'（{len(list_stack)} 段目）')
            body = raw[li.end():].strip()
        else:
            while list_stack and indent < list_stack[-1]:
                list_stack.pop()

        body = re.sub(r'^(>\s?)+', '', body)
        if not body or re.fullmatch(r'[-*_\s]{3,}', body) or body.startswith('<'):
            continue
        if re.match(r'^\[[^\]]+\]:\s', body):  # リンクの定義
            continue

        shown = visible(body)
        if len(shown) > LIMITS['line']:
            add(no, 'line-length', f'（{len(shown)} 字）')
        if sentence_breaks(LINK.sub(r'\1', body)):
            add(no, 'multi-sentence')
        no_links = CODE_SPAN.sub('', AUTOLINK.sub('', re.sub(r'\]\([^)]*\)', ']', body)))
        if BARE_URL.search(no_links):
            add(no, 'bare-url')

    return found


REPO_ROOT = Path(__file__).resolve().parents[2]


def site_excludes() -> list[str]:
    """サイトに載せないファイルの形（docs.json の exclude）。リポジトリ直下からのパスに当てる。"""
    config = Path(__file__).with_name('docs.json')
    return json.loads(config.read_text(encoding='utf-8')).get('exclude', [])


def excluded(path: Path, patterns: list[str]) -> bool:
    try:
        rel = path.resolve().relative_to(REPO_ROOT).as_posix()
    except ValueError:
        return False
    return any(fnmatch.fnmatch(rel, p) for p in patterns)


def iter_markdown(paths: list[str], exclude: list[str] | None = None) -> list[Path]:
    """渡したファイルと、フォルダの中の Markdown。フォルダの中では、サイトに載せないファイルを飛ばす。"""
    patterns = site_excludes() if exclude is None else exclude
    files: list[Path] = []
    for p in paths:
        path = Path(p)
        if path.is_dir():
            files.extend(sorted(
                q for q in path.rglob('*.md') if 'node_modules' not in q.parts and not excluded(q, patterns)
            ))
        elif path.suffix == '.md' and path.exists():
            files.append(path)
    return files


def summarize(findings: list[Finding], total_files: int) -> str:
    hits: Counter[str] = Counter(f.rule for f in findings)
    files: dict[str, set[str]] = defaultdict(set)
    for f in findings:
        files[f.rule].add(f.path)
    out = [f'調べたファイル: {total_files}', '', '| 目安 | 件数 | ファイル数 |', '|---|---|---|']
    for rule in RULES:
        if hits[rule]:
            note = '（目安）' if rule in ADVISORY else ''
            out.append(f'| {RULES[rule]}{note}（{rule}） | {hits[rule]} | {len(files[rule])} |')
    if not findings:
        out.append('| （外れている所はない） | 0 | 0 |')
    per_file = Counter(f.path for f in findings)
    if per_file:
        out += ['', '多いファイル:', '']
        out += [f'- {path}: {n}' for path, n in per_file.most_common(10)]
    return '\n'.join(out)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description='Markdown の書き方の目安から外れている所を挙げる')
    parser.add_argument('paths', nargs='*', default=['notes'], help='ファイルかフォルダ（既定: notes）')
    parser.add_argument('--summary', action='store_true', help='1 件ずつ出さず、件数だけ出す')
    parser.add_argument('--strict', action='store_true', help='見つかれば終了コード 1 にする')
    args = parser.parse_args(argv)

    files = iter_markdown(args.paths)
    findings: list[Finding] = []
    for path in files:
        findings += check_text(path.as_posix(), path.read_text(encoding='utf-8'))

    if args.summary:
        report = summarize(findings, len(files))
        print(report)
        step_summary = os.environ.get('GITHUB_STEP_SUMMARY')
        if step_summary:
            with open(step_summary, 'a', encoding='utf-8') as fh:
                fh.write('## 書き方の目安から外れている所\n\n' + report + '\n')
    else:
        for f in findings:
            print(f)
        print(f'\n{len(findings)} 件（{len(files)} ファイル）。目安は notes/writing-guide.md')

    return 1 if args.strict and any(f.rule not in ADVISORY for f in findings) else 0


if __name__ == '__main__':
    sys.exit(main())
