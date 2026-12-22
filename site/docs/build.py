#!/usr/bin/env python3
"""ドキュメントサイト（Astro Starlight）を組み立てる。

docs.json の sections に書いたフォルダの Markdown を src/content/docs/ に写し、次のことを自動で行う。

- 先頭の情報（タイトル・URL・最終更新日・GitHub の編集リンク）を付ける。タイトルは本文の最初の見出し（#）から取る
- リンクをサイトの URL に直す。Markdown 以外のファイルやフォルダへのリンクは GitHub に向ける
- README のないフォルダには、中の文書の一覧ページを作る
- トップページ（site/docs/index.md）の自動の部分（最近の更新・分野の一覧）を埋める
- サイドバー（src/generated/sidebar.json）を作る

そのあと astro build を動かし、出来たサイトのリンク切れ（ページ・見出し）を調べる。

元のファイルは書き換えない。作るものは毎回消してから作り直すので、同じコミットからは何度動かしても同じサイトになる。
npm のパッケージは package-lock.json が変わったときだけ入れ直す。

使い方（リポジトリ直下で）:
    python3 site/docs/build.py --out /tmp/docs           # 組み立てる（リンク切れは警告だけ）
    python3 site/docs/build.py --out /tmp/docs --strict  # リンク切れがあれば失敗にする（CI 用）
環境変数 SITE_STRICT=1 でも --strict と同じになる（site/build.py --strict から渡る）。
"""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import json
import os
import posixpath
import re
import shutil
import subprocess
import sys
from collections.abc import Callable
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote, urljoin, urlsplit

DOCS_DIR = Path(__file__).resolve().parent
REPO_ROOT = DOCS_DIR.parent.parent
CONTENT_DIR = DOCS_DIR / 'src' / 'content' / 'docs'
GENERATED_DIR = DOCS_DIR / 'src' / 'generated'
PUBLIC_DIR = GENERATED_DIR / 'public'  # astro.config.mjs の publicDir。画像はここに写して、そのまま配る
PAGES_JSON = REPO_ROOT / 'site' / 'pages.json'
TOP_PAGE = 'site/docs/index.md'
LOCK_STAMP = DOCS_DIR / 'node_modules' / '.inventory-lock-sha256'
# フォルダの入口になるファイル。両方あれば README.md を入口にする
INDEX_NAMES = ('README.md', 'index.md')
# 画像はサイトにコピーして配る（埋め込み・リンク・HTML のどれで参照しても）。それ以外のファイルへのリンクは GitHub に向ける
IMAGE_EXTS = {'.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif'}

FENCE_RE = re.compile(r'^\s*(`{3,}|~{3,})')
H1_RE = re.compile(r'^#\s+(.+?)\s*#*\s*$')
CODE_SPAN_RE = re.compile(r'(`+).+?(?<!`)\1(?!`)')
LINK_RE = re.compile(
    r'(?P<bang>!?)\[(?P<text>(?:\\.|[^\[\]\\]|\[(?:\\.|[^\[\]\\])*\])*)\]'
    r'\((?P<sp>\s*)(?P<dest><[^<>\n]*>|[^\s()<>]*(?:\([^\s()]*\)[^\s()<>]*)*)'
    r'(?P<title>\s+(?:"[^"\n]*"|\'[^\'\n]*\'))?\s*\)'
)
# 生の HTML で書いたリンクと画像（<a href> / <img src>）
HTML_ATTR_RE = re.compile(r'(?P<head><(?P<tag>a|img|source)\b[^>]*?\s(?:href|src|srcset)\s*=\s*)(?P<q>["\'])(?P<dest>[^"\']*)(?P=q)', re.IGNORECASE)
SCHEME_RE = re.compile(r'^[a-zA-Z][a-zA-Z0-9+.-]*:')
AUTO_RE = re.compile(r'^<!--\s*auto:(\w+)\s*-->\s*$', re.MULTILINE)
GITHUB_ONLY_RE = re.compile(r'<!--\s*github-only\s*-->.*?<!--\s*/github-only\s*-->\n?', re.DOTALL)
FM_KEY_RE = re.compile(r'^([A-Za-z0-9_-]+)\s*:')


def warn(message: str) -> None:
    print(f'docs: {message}', file=sys.stderr)


def fail(message: str) -> None:
    raise SystemExit(f'docs/build.py: {message}')


# ---------------------------------------------------------------- 設定


@dataclass(frozen=True)
class Section:
    path: str
    title: str


@dataclass(frozen=True)
class Config:
    site_name: str
    site_description: str
    base: str  # サイトの URL のパス部分（例: /inventory/docs/）
    origin: str  # 例: https://p-ota-q.github.io
    root_url: str  # Pages のサイト全体のルート（例: https://p-ota-q.github.io/inventory/）
    repo: str
    branch: str
    sections: tuple[Section, ...]
    exclude: tuple[str, ...]
    recent: int

    def page_url(self, slug: str, frag: str = '') -> str:
        url = self.base + (quote(slug) + '/' if slug else '')
        return url + quote_frag(frag)

    def github_url(self, kind: str, path: str, frag: str = '') -> str:
        url = f'https://github.com/{self.repo}/{kind}/{self.branch}'
        return url + ('/' + quote(path) if path else '') + quote_frag(frag)


def quote_frag(frag: str) -> str:
    return '#' + quote(unquote(frag), safe="-_.~!$&'()*+,;=:@/?") if frag else ''


def load_config() -> Config:
    data = json.loads((DOCS_DIR / 'docs.json').read_text(encoding='utf-8'))
    url = urlsplit(data['site_url'])
    base = url.path if url.path.endswith('/') else url.path + '/'
    slug = base.rstrip('/').rsplit('/', 1)[-1]
    check_pages_slug(slug)
    root_path = base.rstrip('/').rsplit('/', 1)[0] + '/'
    return Config(
        site_name=data['site_name'],
        site_description=data.get('site_description', ''),
        base=base,
        origin=f'{url.scheme}://{url.netloc}',
        root_url=f'{url.scheme}://{url.netloc}{root_path}',
        repo=data['repo'],
        branch=data.get('branch', 'main'),
        sections=tuple(Section(s['path'].strip('/'), s['title']) for s in data['sections']),
        exclude=tuple(data.get('exclude', [])),
        recent=int(data.get('recent', 10)),
    )


def check_pages_slug(slug: str) -> None:
    """docs.json の site_url と、pages.json でこのサイトに付けた slug がずれていないか確かめる。"""
    if not PAGES_JSON.exists():
        return
    pages = json.loads(PAGES_JSON.read_text(encoding='utf-8'))['pages']
    for page in pages:
        if any('site/docs/build.py' in arg for arg in page.get('build', [])) and page['slug'] != slug:
            fail(f'docs.json の site_url（…/{slug}/）と pages.json の slug（{page["slug"]}）を揃えてください')


def load_pages(config: Config) -> dict[str, str]:
    """pages.json で別に配信しているフォルダ → そのページの URL。そこへのリンクはページに向ける。"""
    if not PAGES_JSON.exists():
        return {}
    pages = json.loads(PAGES_JSON.read_text(encoding='utf-8'))['pages']
    return {p['src'].strip('/'): f'{config.root_url}{p["slug"]}/' for p in pages if p.get('src')}


# ---------------------------------------------------------------- Git


def git(*args: str) -> str:
    result = subprocess.run(
        ['git', '-c', 'core.quotePath=false', *args],
        cwd=REPO_ROOT, capture_output=True, text=True, encoding='utf-8', check=True,
    )
    return result.stdout


def list_repo_files() -> set[str]:
    """Git が管理している（または無視されていない）ファイル。ビルドの結果が手元のごみで変わらないように。"""
    out = git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
    return {p for p in out.split('\0') if p and (REPO_ROOT / p).is_file()}


# 冒頭の案内（「> - **結論**: …」と、その続きの「>   …」）と空行のほかに、変わった行があるコミットだけに当たる。
# 案内を足しただけの文書まで「最近の更新」に並べないため。lab/python/repo-dashboard/dashboard.py にも同じものがある
BODY_CHANGED = r'^([^>]|>$|>[^ ]|> [^- ]|> -[^ ]|> - [^*])'


def last_updated(paths: list[str]) -> dict[str, str]:
    """ファイルごとの、本文が最後に変わったコミットの日付（YYYY-MM-DD）。"""
    if git('rev-parse', '--is-shallow-repository').strip() == 'true':
        warn('履歴が浅い clone なので、最終更新日が正しくない文書があります（CI では fetch-depth: 0 にする）')
    log = ('log', '--format=%x1e%cs', '--name-only', '--no-renames')
    # 後ろに足した 2 回目は、本文が変わったコミットが見つからない文書（空のファイルなど）のため
    out = git(*log, '-G', BODY_CHANGED, '--', *paths) + git(*log, '--', *paths)
    dates: dict[str, str] = {}
    for record in out.split('\x1e'):
        lines = [line for line in record.split('\n') if line]
        if lines:
            date, *names = lines
            for name in names:
                dates.setdefault(name, date)
    return dates


# ---------------------------------------------------------------- Markdown の読み取り


def code_mask(lines: list[str]) -> list[bool]:
    """コードブロック（``` や ~~~）の中の行なら True。"""
    mask: list[bool] = []
    fence: str | None = None
    for line in lines:
        m = FENCE_RE.match(line)
        if fence is None:
            if m:
                fence = m.group(1)
            mask.append(fence is not None)
            continue
        mask.append(True)
        stripped = line.strip()
        if m and stripped == m.group(1) and m.group(1)[0] == fence[0] and len(m.group(1)) >= len(fence):
            fence = None
    return mask


def split_front_matter(text: str) -> tuple[list[str], str]:
    if text.startswith('---\n'):
        end = text.find('\n---\n', 3)
        if end != -1:
            return text[4:end].split('\n'), text[end + 5:]
    return [], text


def plain(text: str) -> str:
    """見出しや段落の Markdown の飾りを外して、ただの文字列にする。"""
    text = re.sub(r'!\[([^\]]*)\]\([^)]*\)', r'\1', text)
    text = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', text)
    text = re.sub(r'</?[A-Za-z][^>]*>', '', text)
    text = re.sub(r'\*\*|__|`', '', text)
    return re.sub(r'\s+', ' ', text).strip()


def find_h1(lines: list[str], mask: list[bool]) -> int | None:
    for i, line in enumerate(lines):
        if not mask[i] and H1_RE.match(line):
            return i
    return None


def first_paragraph(lines: list[str], limit: int = 80) -> str:
    """最初の段落（見出し・表・リスト・引用を除く）を、最初の「。」か limit 文字まで。"""
    mask = code_mask(lines)
    para: list[str] = []
    for i, line in enumerate(lines):
        s = line.strip()
        skip = mask[i] or not s or s.startswith(('#', '|', '>', '-', '*', '+', '<', '![', '---')) or re.match(r'^\d+[.)]\s', s)
        if skip:
            if para:
                break
            continue
        para.append(s)
    text = plain(' '.join(para))
    if '。' in text:
        text = text[: text.index('。') + 1]
    return text if len(text) <= limit else text[: limit - 1] + '…'


def heading_label(lines: list[str], name: str) -> str | None:
    """親の README の「### name/ — 説明」という見出しから、フォルダの呼び名を取る。"""
    pattern = re.compile(r'^#{1,6}\s+`?' + re.escape(name) + r'/?`?\s*[—–-]+\s*(.+?)\s*$')
    for line in lines:
        m = pattern.match(line)
        if m:
            return plain(m.group(1))
    return None


# ---------------------------------------------------------------- リンクの書き換え


class Linker:
    """リポジトリの中の相対リンクを、サイトで動く URL に直す。

    - サイトに載せる Markdown → そのページの URL（#見出し もそのまま）
    - フォルダ → 入口のページ（README か、自動で作る一覧）。サイトにないフォルダは GitHub
    - 画像 → サイトにコピーして、元のパスと同じ URL で配る
    - pages.json で別に配信しているフォルダの中 → そのページ
    - それ以外のファイル → GitHub
    - 存在しないリンク先 → 問題として記録し、GitHub に向ける（ビルドは止めない）
    """

    def __init__(
        self,
        config: Config,
        files: set[str],
        page_slugs: dict[str, str],
        dir_slugs: dict[str, str],
        pages: dict[str, str],
    ) -> None:
        self.config = config
        self.files = files
        self.dirs = {posixpath.dirname(f) for f in files}
        for d in list(self.dirs):
            while d:
                d = posixpath.dirname(d)
                self.dirs.add(d)
        self.page_slugs = page_slugs
        self.dir_slugs = dir_slugs
        self.pages = pages

    def rewrite(self, text: str, src: str, line_offset: int = 0) -> tuple[str, list[str], set[str]]:
        """text の中のリンクを書き換える。src はリンクの基準になる元のファイル（リポジトリ直下からのパス）。

        line_offset は、問題を報告するときに行番号へ足す数（text より前に先頭の情報があるとき）。
        """
        problems: list[str] = []
        assets: set[str] = set()
        lines = text.split('\n')
        mask = code_mask(lines)

        def apply(line: str, lineno: int, pattern: re.Pattern[str], build: Callable[[re.Match[str], str], str]) -> str:
            # インラインコード（`...`）の中から始まるものは書き換えない
            spans = [(m.start(), m.end()) for m in CODE_SPAN_RE.finditer(line)]

            def replace(m: re.Match[str]) -> str:
                if any(start <= m.start() < end for start, end in spans):
                    return m.group(0)
                dest = m.group('dest')
                raw = dest[1:-1] if dest.startswith('<') else dest
                new, problem, asset = self.resolve(raw, src)
                if problem:
                    problems.append(f'{src}:{lineno}: {problem}')
                if asset:
                    assets.add(asset)
                return m.group(0) if new is None else build(m, new)

            return pattern.sub(replace, line)

        for i, line in enumerate(lines):
            if mask[i]:
                continue
            lineno = i + 1 + line_offset
            if '](' in line:
                line = apply(line, lineno, LINK_RE, lambda m, new: f"{m.group('bang')}[{m.group('text')}]({new}{m.group('title') or ''})")
            if '<' in line:
                line = apply(line, lineno, HTML_ATTR_RE, lambda m, new: f"{m.group('head')}{m.group('q')}{new}{m.group('q')}")
            lines[i] = line
        return '\n'.join(lines), problems, assets

    def resolve(self, raw: str, src: str) -> tuple[str | None, str | None, str | None]:
        """リンク先 raw を、(新しいリンク先, 問題, コピーする画像) にする。書き換えないときは新しいリンク先が None。"""
        if not raw or raw.startswith('#') or raw.startswith('//') or SCHEME_RE.match(raw):
            return None, None, None
        path, _, frag = raw.partition('#')
        path = unquote(path.split('?', 1)[0])
        if path.startswith('/'):
            # GitHub ではリポジトリ直下からのパスになる
            rel = posixpath.normpath(path.lstrip('/') or '.')
        else:
            rel = posixpath.normpath(posixpath.join(posixpath.dirname(src), path))
        rel = '' if rel == '.' else rel
        if rel == '..' or rel.startswith('../'):
            return None, f'リポジトリの外を指しています: {raw}', None
        if rel in self.files:
            if rel in self.page_slugs:
                return self.config.page_url(self.page_slugs[rel], frag), None, None
            if posixpath.splitext(rel)[1].lower() in IMAGE_EXTS:
                return self.config.base + quote(rel) + quote_frag(frag), None, rel
            return self._pages_url(rel, frag) or self.config.github_url('blob', rel, frag), None, None
        if rel == '' or rel in self.dirs:
            if rel in self.dir_slugs:
                return self.config.page_url(self.dir_slugs[rel], frag), None, None
            return self._pages_url(rel, frag, is_dir=True) or self.config.github_url('tree', rel, frag), None, None
        return self.config.github_url('blob', rel, frag), f'リンク先がありません: {raw}', None

    def _pages_url(self, rel: str, frag: str, is_dir: bool = False) -> str | None:
        for src_dir, url in self.pages.items():
            if rel == src_dir or rel.startswith(src_dir + '/'):
                sub = rel[len(src_dir):].lstrip('/')
                return url + quote(sub) + ('/' if is_dir and sub else '') + quote_frag(frag)
        return None


# ---------------------------------------------------------------- 文書の組み立て


@dataclass
class Doc:
    slug: str
    staged: str  # src/content/docs/ からのパス
    title: str
    body: str
    src: str | None = None  # 元のファイル（自動で作るページは None）
    front: tuple[str, ...] = ()  # 元のファイルにあった先頭の情報（そのまま残す）
    date: str | None = None
    pagefind: bool = True
    set_slug: bool = True  # False なら、URL はファイル名から決まる（トップと 404）
    draft: bool = False  # True なら通常のページとしては作らない（404 は Starlight が専用の経路で使う）


class Builder:
    def __init__(self, config: Config, files: set[str], dates: dict[str, str], pages: dict[str, str]) -> None:
        self.config = config
        self.files = files
        self.dates = dates
        self.sections = {s.path: s for s in config.sections}
        self.sources = sorted(f for f in files if f.endswith('.md') and self._included(f))
        self.texts = {f: (REPO_ROOT / f).read_text(encoding='utf-8') for f in self.sources}
        self.index_of = self._find_indexes()
        self.page_slugs = {f: self._slug(f) for f in self.sources}
        self._check_duplicate_slugs()
        # 文書を含むフォルダ（入口の一覧ページを持つ）
        self.doc_dirs: set[str] = set()
        for f in self.sources:
            d = posixpath.dirname(f)
            while d and self._in_sections(d):
                self.doc_dirs.add(d)
                d = posixpath.dirname(d)
        self.dir_slugs = {d: d for d in self.doc_dirs}
        self.linker = Linker(config, files, self.page_slugs, self.dir_slugs, pages)
        self.problems: list[str] = []
        self.assets: set[str] = set()

    # --- 対象のファイル

    def _in_sections(self, path: str) -> bool:
        return any(path == s or path.startswith(s + '/') for s in self.sections)

    def _included(self, path: str) -> bool:
        return self._in_sections(path) and not any(fnmatch.fnmatch(path, p) for p in self.config.exclude)

    def _find_indexes(self) -> dict[str, str]:
        index_of: dict[str, str] = {}
        for name in reversed(INDEX_NAMES):
            for f in self.sources:
                if posixpath.basename(f) == name:
                    index_of[posixpath.dirname(f)] = f
        return index_of

    def _slug(self, path: str) -> str:
        d = posixpath.dirname(path)
        return d if self.index_of.get(d) == path else path[: -len('.md')]

    def _check_duplicate_slugs(self) -> None:
        seen: dict[str, str] = {}
        for f, slug in self.page_slugs.items():
            if slug in seen:
                fail(f'{seen[slug]} と {f} が同じ URL（{slug}/）になります。どちらかの名前を変えてください')
            seen[slug] = f

    # --- タイトルと呼び名

    def title_of(self, path: str) -> str:
        front, body = split_front_matter(self.texts[path])
        for line in front:
            m = re.match(r'^title\s*:\s*(.+?)\s*$', line)
            if m:
                return m.group(1).strip('"\'')
        d = posixpath.dirname(path)
        if self.index_of.get(d) == path and d in self.sections:
            return self.sections[d].title
        lines = body.split('\n')
        i = find_h1(lines, code_mask(lines))
        if i is not None:
            return plain(H1_RE.match(lines[i]).group(1))
        if self.index_of.get(d) == path:
            return self.dir_label(d, use_index=False)
        return posixpath.splitext(posixpath.basename(path))[0]

    def dir_label(self, d: str, use_index: bool = True) -> str:
        if d in self.sections:
            return self.sections[d].title
        index = self.index_of.get(d)
        if use_index and index:
            return self.title_of(index)
        parent_index = self.index_of.get(posixpath.dirname(d))
        if parent_index:
            label = heading_label(self.texts[parent_index].split('\n'), posixpath.basename(d))
            if label:
                return label
        return posixpath.basename(d)

    def children(self, d: str) -> tuple[list[str], list[str]]:
        """フォルダの直下の、文書を含むフォルダと、入口以外の文書。"""
        subdirs = sorted(x for x in self.doc_dirs if posixpath.dirname(x) == d)
        files = sorted(f for f in self.sources if posixpath.dirname(f) == d and self.index_of.get(d) != f)
        return subdirs, files

    def description(self, d: str) -> str:
        index = self.index_of.get(d)
        if not index:
            return ''
        _, body = split_front_matter(self.texts[index])
        return first_paragraph(body.split('\n'))

    # --- ページを作る

    def site_body(self, text: str, src: str, line_offset: int = 0, drop_h1: bool = True) -> str:
        """本文をサイト用にする。リンクを直し（行番号を元のファイルと揃えるため最初に）、
        <!-- github-only --> の所と、タイトルになる最初の見出しを消す。"""
        text, problems, assets = self.linker.rewrite(text, src, line_offset)
        self.problems += problems
        self.assets |= assets
        lines = GITHUB_ONLY_RE.sub('', text).split('\n')
        if drop_h1:
            # Starlight はタイトルを見出しとして出すので、本文の最初の見出しは消す
            i = find_h1(lines, code_mask(lines))
            if i is not None:
                del lines[i]
        return '\n'.join(lines)

    def source_doc(self, path: str) -> Doc:
        front, body = split_front_matter(self.texts[path])
        has_title = any(re.match(r'^title\s*:', line) for line in front)
        text = self.site_body(body, path, line_offset=len(front) + 2 if front else 0, drop_h1=not has_title)
        return Doc(
            slug=self.page_slugs[path], staged=path, title=self.title_of(path), body=text,
            src=path, front=tuple(front), date=self.dates.get(path),
        )

    def folder_doc(self, d: str) -> Doc:
        lines = ['このフォルダの文書の一覧です（自動で作っています）。', '']
        lines += self.list_children(d)
        return Doc(slug=d, staged=f'{d}/index.md', title=self.dir_label(d), body='\n'.join(lines) + '\n', pagefind=False)

    def list_children(self, d: str) -> list[str]:
        subdirs, files = self.children(d)
        lines = []
        for sub in subdirs:
            desc = self.description(sub)
            lines.append(f'- [{self.dir_label(sub)}]({self.config.page_url(self.dir_slugs[sub])})' + (f' — {desc}' if desc else ''))
        for f in files:
            lines.append(f'- [{self.title_of(f)}]({self.config.page_url(self.page_slugs[f])})')
        return lines

    def top_doc(self) -> Doc:
        source = (REPO_ROOT / TOP_PAGE).read_text(encoding='utf-8')
        lines = source.split('\n')
        i = find_h1(lines, code_mask(lines))
        title = plain(H1_RE.match(lines[i]).group(1)) if i is not None else self.config.site_name
        text = self.site_body(source, TOP_PAGE)
        text = AUTO_RE.sub(lambda m: self.auto_block(m.group(1)), text)
        return Doc(
            slug='', staged='index.md', title=title, body=text, src=TOP_PAGE,
            date=self.dates.get(TOP_PAGE), pagefind=False, set_slug=False,
        )

    def auto_block(self, name: str) -> str:
        if name == 'recent':
            # 分野の入口（notes/README.md など）は文書を足すたびに変わるので、最近の更新には出さない
            section_indexes = {self.index_of.get(s) for s in self.sections}
            docs = sorted(
                (f for f in self.sources if f in self.dates and f not in section_indexes),
                key=lambda f: (self.dates[f], f),
                reverse=True,
            )[: self.config.recent]
            return '\n'.join(
                f'- {self.dates[f]} [{self.title_of(f)}]({self.config.page_url(self.page_slugs[f])})（{self.section_of(f)}）'
                for f in docs
            )
        if name == 'sections':
            blocks = []
            for section in self.config.sections:
                if section.path not in self.doc_dirs:
                    continue
                blocks.append(f'### [{section.title}]({self.config.page_url(self.dir_slugs[section.path])})\n')
                blocks.append('\n'.join(self.list_children(section.path)) + '\n')
            return '\n'.join(blocks).rstrip('\n')
        fail(f'{TOP_PAGE} の <!-- auto:{name} --> は使えません（recent か sections）')
        return ''

    def section_of(self, path: str) -> str:
        for s in self.config.sections:
            if path.startswith(s.path + '/'):
                return s.title
        return ''

    def not_found_doc(self) -> Doc:
        body = (
            'お探しのページは、名前が変わったか、消えたのかもしれません。\n\n'
            f'[トップ（やりたいことから探す）]({self.config.base}) から探すか、画面の上の検索を使ってください。\n'
        )
        return Doc(slug='404', staged='404.md', title='ページが見つかりません', body=body, pagefind=False, set_slug=False, draft=True)

    def all_docs(self) -> list[Doc]:
        docs = [self.top_doc(), self.not_found_doc()] + [self.source_doc(f) for f in self.sources]
        docs += [self.folder_doc(d) for d in sorted(self.doc_dirs) if d not in self.index_of]
        return docs

    # --- サイドバー

    def sidebar(self) -> list[dict]:
        def folder(d: str) -> dict:
            subdirs, files = self.children(d)
            if not subdirs and not files:
                return {'label': self.dir_label(d), 'slug': self.dir_slugs[d]}
            items: list[dict] = [{'label': '概要' if d in self.index_of else '一覧', 'slug': self.dir_slugs[d]}]
            items += [folder(sub) for sub in subdirs]
            items += [{'slug': self.page_slugs[f]} for f in files]
            return {'label': self.dir_label(d), 'collapsed': True, 'items': items}

        items: list[dict] = [{'label': 'トップ（やりたいことから探す）', 'link': '/'}]
        items += [folder(s.path) for s in self.config.sections if s.path in self.doc_dirs]
        items.append({'label': 'サイトのホームへ', 'link': self.config.root_url})
        return items


def render(doc: Doc, config: Config) -> str:
    """Starlight に渡す Markdown（先頭の情報 + 本文）を作る。元の先頭の情報にある項目は、そちらを優先する。"""
    own_keys = {m.group(1) for line in doc.front if (m := FM_KEY_RE.match(line))}
    meta: list[tuple[str, str]] = [('title', json.dumps(doc.title, ensure_ascii=False))]
    if doc.set_slug:
        meta.append(('slug', json.dumps(doc.slug, ensure_ascii=False)))
    edit = config.github_url('edit', doc.src) if doc.src else None
    meta.append(('editUrl', json.dumps(edit) if edit else 'false'))
    if doc.date:
        meta.append(('lastUpdated', doc.date))
    if not doc.pagefind:
        meta.append(('pagefind', 'false'))
    if doc.draft:
        meta.append(('draft', 'true'))
    lines = ['---'] + [f'{k}: {v}' for k, v in meta if k not in own_keys] + list(doc.front) + ['---', '']
    return '\n'.join(lines) + doc.body.lstrip('\n')


def stage(config: Config) -> tuple[dict[str, str], list[str]]:
    """src/content/docs/ とサイドバーを作り直す。(URL のパス → 元のファイル, 問題) を返す。"""
    files = list_repo_files()
    dates = last_updated([s.path for s in config.sections] + [TOP_PAGE])
    builder = Builder(config, files, dates, load_pages(config))
    docs = builder.all_docs()

    for path in (CONTENT_DIR, GENERATED_DIR):
        if path.exists():
            shutil.rmtree(path)
    for doc in docs:
        target = CONTENT_DIR / doc.staged
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(render(doc, config), encoding='utf-8')
    for asset in sorted(builder.assets):
        target = PUBLIC_DIR / asset
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(REPO_ROOT / asset, target)
    GENERATED_DIR.mkdir(parents=True, exist_ok=True)
    (GENERATED_DIR / 'sidebar.json').write_text(
        json.dumps(builder.sidebar(), ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
    )
    generated = sum(1 for d in docs if d.src is None and d.slug != '404')
    print(f'文書 {len(docs) - generated - 1} 件と、フォルダの一覧ページ {generated} 件を用意しました')
    url_to_src = {unquote(config.page_url(d.slug)): d.src or f'（自動）{d.staged}' for d in docs}
    return url_to_src, builder.problems


# ---------------------------------------------------------------- Astro


def ensure_node_modules() -> None:
    """package-lock.json が変わったときだけ npm ci する。"""
    digest = hashlib.sha256((DOCS_DIR / 'package-lock.json').read_bytes()).hexdigest()
    if LOCK_STAMP.exists() and LOCK_STAMP.read_text().strip() == digest:
        return
    if not shutil.which('npm'):
        fail('npm が見つかりません。Node.js（package.json の engines の版）を入れてください')
    print('npm ci（パッケージが入っていないか、package-lock.json が変わったので入れ直します）')
    subprocess.run(['npm', 'ci', '--no-audit', '--no-fund'], cwd=DOCS_DIR, check=True)
    LOCK_STAMP.write_text(digest + '\n')


def prepare_out(out: Path) -> None:
    """出力先を空にする。リポジトリのファイルを消さないよう確かめてから。"""
    if out == REPO_ROOT or out in REPO_ROOT.parents or out == DOCS_DIR or DOCS_DIR / 'src' in (out, *out.parents):
        fail(f'出力先 {out} には書き出せません')
    if (out / '.git').exists():
        fail(f'出力先 {out} は git リポジトリのようです')
    if REPO_ROOT in out.parents and git('ls-files', '--', str(out)).strip():
        fail(f'出力先 {out} には Git で管理しているファイルがあります。別のフォルダを指定してください')
    if out.exists():
        shutil.rmtree(out)


def astro_build(out: Path) -> None:
    # 前回の内容の控え（.astro）が残っていると、消した文書が残ることがあるので、毎回消す
    for cache in (DOCS_DIR / '.astro', DOCS_DIR / 'node_modules' / '.astro'):
        if cache.exists():
            shutil.rmtree(cache)
    env = {**os.environ, 'DOCS_OUT_DIR': str(out), 'ASTRO_TELEMETRY_DISABLED': '1'}
    subprocess.run([str(DOCS_DIR / 'node_modules' / '.bin' / 'astro'), 'build'], cwd=DOCS_DIR, env=env, check=True)


# ---------------------------------------------------------------- 出来たサイトのリンク切れ


class _PageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.ids: set[str] = set()
        self.links: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        for key in ('id', 'name') if tag == 'a' else ('id',):
            if values.get(key):
                self.ids.add(values[key])
        if tag == 'a' and values.get('href'):
            self.links.append(values['href'])
        if tag == 'img' and values.get('src'):
            self.links.append(values['src'])


def verify_site(out: Path, base: str, url_to_src: dict[str, str]) -> list[str]:
    """出来た HTML の中の、サイトの中へのリンク（ページ・ファイル・#見出し）が全部あるかを調べる。"""
    pages: dict[str, _PageParser] = {}
    for html in sorted(out.rglob('*.html')):
        rel = html.relative_to(out).as_posix()
        url = base + (rel[: -len('index.html')] if rel.endswith('index.html') else rel)
        parser = _PageParser()
        parser.feed(html.read_text(encoding='utf-8'))
        pages[url] = parser

    problems: set[str] = set()
    for url, parser in pages.items():
        for href in parser.links:
            parts = urlsplit(urljoin('https://site.invalid' + url, href))
            if parts.netloc != 'site.invalid':
                continue
            path, frag = unquote(parts.path), unquote(parts.fragment)
            if not path.startswith(base):
                continue
            target = pages.get(path) or (pages.get(path + '/') if not path.endswith('/') else None)
            where = url_to_src.get(url, url)
            if target is None:
                if not (out / path[len(base):]).is_file():
                    problems.add(f'{where}: リンク先のページがありません: {unquote(href)}')
                continue
            if frag and frag not in target.ids:
                problems.add(f'{where}: リンク先の見出しがありません: {unquote(href)}')
    return sorted(problems)


# ----------------------------------------------------------------


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description='ドキュメントサイトを組み立てる')
    parser.add_argument('--out', required=True, help='出力先のフォルダ（中身は消してから作る）')
    parser.add_argument('--strict', action='store_true', help='リンク切れがあれば失敗にする')
    args = parser.parse_args(argv)
    strict = args.strict or os.environ.get('SITE_STRICT') == '1'
    out = Path(args.out).resolve()

    config = load_config()
    url_to_src, problems = stage(config)
    ensure_node_modules()
    prepare_out(out)
    astro_build(out)
    problems += verify_site(out, config.base, url_to_src)

    if problems:
        print(f'\nリンクの問題が {len(problems)} 件あります（GitHub とサイトの両方で壊れています）:', file=sys.stderr)
        for problem in problems:
            print(f'  - {problem}', file=sys.stderr)
        if strict:
            return 1
    print(f'ドキュメントサイトを組み立てました → {out}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
