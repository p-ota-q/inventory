"""判断ガイド（guides/）から、どの文書にもたどれるかを確かめる。

調べること:
  1. サイトに載る文書が、どれかの guides/*.md からリンクされている
  2. 文書の冒頭（# 見出しのすぐ下）に「結論・読むとき・判断ガイド」の案内がある
  3. 案内の「判断ガイド」のリンク先が実際にあり、そのガイドからも文書にリンクしている
  4. 分野ごとのガイドが、目次（guides/README.md）からリンクされている

対象は docs.json の sections と exclude で決まる（ドキュメントサイトと同じ）。
見つかれば終了コード 1。

実行（リポジトリ直下で）:
    python3 site/docs/guide_check.py
"""

from __future__ import annotations

import posixpath
import re
import sys
from pathlib import Path
from urllib.parse import unquote

sys.path.insert(0, str(Path(__file__).resolve().parent))

import build  # noqa: E402

GUIDES = 'guides'
TOP = f'{GUIDES}/README.md'

# 冒頭の案内を入れないもの。ガイドからのリンクは要る
NO_INTRO = {
    'lab/typescript/vscode-grogu/README.md': '拡張機能の配布ページにそのまま出る',
    'lab/typescript/vscode-grogu/CHANGELOG.md': '拡張機能の配布ページにそのまま出る',
}
NO_INTRO_PREFIX = {'articles/': '投稿先に出す原稿なので、本文に案内を混ぜない'}

LINK_RE = re.compile(r'(?<!!)\[[^\]]*\]\(\s*<?([^)\s>]+)')
LABELS = ('結論', '読むとき', '判断ガイド')
INTRO_RE = {label: re.compile(rf'^> - \*\*{label}\*\*: *\S') for label in LABELS}


def section_index(path: str) -> bool:
    """分野の入口（notes/README.md など）。中の文書の一覧なので、ガイドの対象にしない。"""
    return path.count('/') == 1 and path.endswith('/README.md')


def links(text: str, src: str) -> set[str]:
    """本文（コードの外）から相対パスでリンクしているファイル。リポジトリ直下からのパスで返す。"""
    lines = text.split('\n')
    found: set[str] = set()
    for line, in_code in zip(lines, build.code_mask(lines)):
        if in_code:
            continue
        for dest in LINK_RE.findall(line):
            path = unquote(dest.split('#', 1)[0])
            if path and not build.SCHEME_RE.match(dest):
                found.add(posixpath.normpath(posixpath.join(posixpath.dirname(src), path)))
    return found


def intro_lines(text: str) -> list[str]:
    """# 見出しのすぐ下（見出しがなければ先頭）の、最初の引用のかたまり。"""
    _, body = build.split_front_matter(text)
    lines = body.split('\n')
    h1 = build.find_h1(lines, build.code_mask(lines))
    start = 0 if h1 is None else h1 + 1
    while start < len(lines) and not lines[start].strip():
        start += 1
    end = start
    while end < len(lines) and lines[end].startswith('>'):
        end += 1
    return lines[start:end]


def check(texts: dict[str, str]) -> list[str]:
    """サイトに載る全文書（パス → 本文）を調べて、足りないことを返す。"""
    problems: list[str] = []
    guides = {p: links(t, p) for p, t in texts.items() if p.startswith(f'{GUIDES}/')}
    if TOP not in guides:
        return [f'{TOP}: 判断ガイドの目次がありません']
    for path in sorted(set(guides) - {TOP} - guides[TOP]):
        problems.append(f'{path}: 目次（{TOP}）からリンクされていません')
    linked = {dest for path, dests in guides.items() if path != TOP for dest in dests}

    for path, text in sorted(texts.items()):
        if path in guides or section_index(path):
            continue
        if path not in linked:
            problems.append(f'{path}: どの判断ガイド（{GUIDES}/*.md）からもリンクされていません')
        if path in NO_INTRO or path.startswith(tuple(NO_INTRO_PREFIX)):
            continue
        intro = intro_lines(text)
        missing = [label for label in LABELS if not any(INTRO_RE[label].match(line) for line in intro)]
        if missing:
            problems.append(f'{path}: 冒頭の案内に「{"・".join(missing)}」がありません')
            continue
        row = next(line for line in intro if INTRO_RE['判断ガイド'].match(line))
        dests = links(row, path)
        if not dests or not dests <= set(guides) - {TOP}:
            problems.append(f'{path}: 冒頭の「判断ガイド」が {GUIDES}/ の分野別のガイドを指していません')
        elif not any(path in guides[dest] for dest in dests):
            problems.append(f'{path}: 冒頭で指しているガイド（{"・".join(sorted(dests))}）から、この文書へのリンクがありません')
    return problems


def main() -> int:
    builder = build.Builder(build.load_config(), build.list_repo_files(), {}, {})
    problems = check(builder.texts)
    for problem in problems:
        print(problem)
    if problems:
        print(f'\n{len(problems)} 件。直し方は notes/writing-guide.md の「9. 文書の形」')
        return 1
    print(f'判断ガイドから、{len(builder.texts)} 件の文書を確かめました')
    return 0


if __name__ == '__main__':
    sys.exit(main())
