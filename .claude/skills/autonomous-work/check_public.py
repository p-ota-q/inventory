#!/usr/bin/env python3
"""公開リポジトリに出す前に、差分や文章に「出してはいけないもの」が無いかを見る。

見るもの:
  - localhost と説明用の範囲（RFC 5737）以外の IPv4 アドレス
  - 手元のパス（/home/<名前>/・/Users/<名前>/・C:\\Users\\<名前>\\）
  - 鍵やトークンの形（AWS・GitHub・Anthropic・Slack・Google・秘密鍵）
  - メールアドレス（example.com などの説明用と、noreply は除く）
  - Tailscale の端末の名前（*.ts.net）
  - 自分だけの禁止語（.git/info/public-denylist か、環境変数 PRIVATE_WORDS。リポジトリには入らない）

使い方:
  python3 .claude/skills/autonomous-work/check_public.py            # origin/main からの差分（まだ入れていないファイルも）
  python3 .claude/skills/autonomous-work/check_public.py --base main
  python3 .claude/skills/autonomous-work/check_public.py --text 下書き.md  # issue や PR に書く文章
  echo '本文' | python3 .claude/skills/autonomous-work/check_public.py --text -
  python3 .claude/skills/autonomous-work/check_public.py --ci       # CI 用。見つけた文字と、禁止語の場所を出さない

見つかれば終了コード 1。
わざと書く行（説明の例など）は、同じ行に `public-ok` と書けば飛ばす（禁止語は飛ばさない）。
"""

from __future__ import annotations

import argparse
import ipaddress
import os
import re
import subprocess
import sys
import unicodedata
from dataclasses import dataclass
from pathlib import Path

IGNORE_MARK = 'public-ok'

# 書いてよい IPv4 の範囲（localhost・未指定・説明用）
ALLOWED_NETWORKS = [
    ipaddress.ip_network(n)
    for n in ('127.0.0.0/8', '0.0.0.0/32', '192.0.2.0/24', '198.51.100.0/24', '203.0.113.0/24')
]

# パスに出てきてよい名前（説明用の置き換え・CI の利用者）
ALLOWED_PATH_NAMES = {'user', 'username', 'you', 'example', 'runner', 'me', 'name'}

# 書いてよいメールのドメイン（説明用）
# Dependabot がコミットの署名に使う、公開の窓口
ALLOWED_EMAILS = {'support@github.com'}  # public-ok
ALLOWED_EMAIL_DOMAINS = ('example.com', 'example.org', 'example.net', 'example.jp')

IPV4 = re.compile(r'(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w]|\.\d)')
LOCAL_PATH = re.compile(r'(?:/home/|/Users/|[A-Za-z]:[\\/]+Users[\\/]+)([^\s/\\"\'`<>$%{}()]+)', re.IGNORECASE)  # public-ok（パスの形そのもの）
EMAIL = re.compile(r'(?<![\w.+-])([\w.+-]+)@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)')
TAILNET = re.compile(r'\b[\w-]+(?:\.[\w-]+)*\.ts\.net\b', re.IGNORECASE)
SECRETS = [
    ('AWS のアクセスキー', re.compile(r'\b(?:AKIA|ASIA)[0-9A-Z]{16}\b')),
    ('GitHub のトークン', re.compile(r'\bgh[pousr]_[A-Za-z0-9]{30,}\b')),
    ('GitHub のトークン', re.compile(r'\bgithub_pat_[A-Za-z0-9_]{20,}\b')),
    ('Anthropic の API キー', re.compile(r'\bsk-ant-[A-Za-z0-9_-]{20,}')),
    ('Slack のトークン', re.compile(r'\bxox[abprs]-[A-Za-z0-9-]{10,}')),
    ('Google の API キー', re.compile(r'\bAIza[0-9A-Za-z_-]{35}\b')),
    ('秘密鍵', re.compile(r'-----BEGIN [A-Z ]*PRIVATE KEY-----')),
]


@dataclass(frozen=True)
class Finding:
    where: str
    line: int
    kind: str
    text: str

    def __str__(self) -> str:
        return f'{self.where}:{self.line}: {self.kind}: {self.text}'


def mask(value: str) -> str:
    """鍵は先頭だけ見せる（結果を貼ったときに漏らさないため）。"""
    return value[:6] + '…' if len(value) > 6 else '…'


def load_denylist(repo: Path | None) -> list[str]:
    """自分だけの禁止語。勤め先・取引先・端末の名前など、リポジトリに書けない語を置く。"""
    paths = []
    if os.environ.get('PUBLIC_DENYLIST_FILE'):
        paths.append(Path(os.environ['PUBLIC_DENYLIST_FILE']))
    if repo is not None:
        paths.append(repo / '.git' / 'info' / 'public-denylist')
    words: list[str] = []
    for p in paths:
        if p.is_file():
            for raw in p.read_text(encoding='utf-8').splitlines():
                w = raw.strip()
                if w and not w.startswith('#'):
                    words.append(w)
    # GitHub Actions のシークレット。カンマか改行で区切る。1 文字の語は、何にでも当たるので使わない
    secret = re.split(r'[\n,]', os.environ.get('PRIVATE_WORDS', ''))
    words.extend(w.strip() for w in secret if len(w.strip()) >= 2)
    return words


def fold(text: str) -> str:
    """全角と半角、大文字と小文字の違いをなくす。"""
    return unicodedata.normalize('NFKC', text).lower()


def check_line(line: str, denylist: list[str]) -> list[tuple[str, str]]:
    """1 行を調べ、（種類, 見つけた文字）の一覧を返す。"""
    folded = fold(line)
    found = [('禁止語', mask(w)) for w in denylist if fold(w) in folded]
    if IGNORE_MARK in line:
        return found
    for m in IPV4.finditer(line):
        try:
            ip = ipaddress.ip_address(m.group(0))
        except ValueError:
            continue
        if not any(ip in n for n in ALLOWED_NETWORKS):
            found.append(('IP アドレス', m.group(0)))
    for m in LOCAL_PATH.finditer(line):
        if m.group(1).lower() not in ALLOWED_PATH_NAMES:
            found.append(('手元のパス', m.group(0)))
    for m in EMAIL.finditer(line):
        local, domain = m.group(1), m.group(2).lower()
        if local.lower() in ('git', 'noreply') or 'noreply' in domain:
            continue
        if f'{local}@{domain}'.lower() in ALLOWED_EMAILS or domain.endswith(ALLOWED_EMAIL_DOMAINS):
            continue
        # パッケージの版の指定（name@1.2.3）はメールではない
        if re.fullmatch(r'[\d.]+', domain):
            continue
        found.append(('メールアドレス', m.group(0)))
    for m in TAILNET.finditer(line):
        found.append(('Tailscale の名前', m.group(0)))
    for kind, pattern in SECRETS:
        for m in pattern.finditer(line):
            found.append((kind, mask(m.group(0))))
    return found


def check_text(where: str, text: str, denylist: list[str], first_line: int = 1) -> list[Finding]:
    results = []
    for i, line in enumerate(text.splitlines(), start=first_line):
        for kind, value in check_line(line, denylist):
            results.append(Finding(where, i, kind, value))
    return results


def parse_diff(diff: str) -> list[tuple[str, int, str]]:
    """`git diff -U0` の出力から、足した行を（ファイル, 行番号, 中身）で返す。"""
    added: list[tuple[str, int, str]] = []
    path = ''
    line_no = 0
    for raw in diff.splitlines():
        if raw.startswith('+++ '):
            target = raw[4:]
            path = target[2:] if target.startswith('b/') else target
            continue
        if raw.startswith('@@'):
            m = re.search(r'\+(\d+)', raw)
            line_no = int(m.group(1)) if m else 0
            continue
        if raw.startswith('+') and path and path != '/dev/null':
            added.append((path, line_no, raw[1:]))
            line_no += 1
    return added


def git(repo: Path, *args: str) -> str:
    return subprocess.run(
        ['git', '-C', str(repo), *args], check=True, capture_output=True, text=True, encoding='utf-8', errors='replace'
    ).stdout


def check_repo(repo: Path, base: str, denylist: list[str]) -> list[Finding]:
    merge_base = git(repo, 'merge-base', base, 'HEAD').strip()
    results: list[Finding] = []
    for path, line_no, content in parse_diff(git(repo, 'diff', '-U0', '--no-color', '--no-ext-diff', merge_base)):
        for kind, value in check_line(content, denylist):
            results.append(Finding(path, line_no, kind, value))
    # ファイルの名前と、コミットメッセージも公開される
    names = git(repo, 'diff', '--name-only', '-z', '--diff-filter=d', merge_base).split('\0')
    results.extend(f for name in names if name for f in check_text('ファイルの名前', name, denylist))
    log = git(repo, 'log', '--format=%B', f'{merge_base}..HEAD')
    results.extend(check_text('コミットメッセージ', log, denylist))
    for path in git(repo, 'ls-files', '--others', '--exclude-standard').splitlines():
        file = repo / path
        try:
            text = file.read_text(encoding='utf-8')
        except (UnicodeDecodeError, OSError):
            continue
        results.extend(check_text(path, text, denylist))
    return results


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description='公開してはいけないものが差分や文章に無いかを見る')
    parser.add_argument('--base', help='比べる先（既定は origin/main。無ければ main）')
    parser.add_argument('--text', help='差分の代わりに調べるファイル（- なら標準入力）')
    parser.add_argument('--ci', action='store_true', help='公開の記録に残らないよう、見つけた文字と、禁止語の場所を出さない')
    args = parser.parse_args(argv)

    try:
        repo = Path(git(Path.cwd(), 'rev-parse', '--show-toplevel').strip())
    except (subprocess.CalledProcessError, FileNotFoundError):
        repo = None
    denylist = load_denylist(repo)

    if args.text:
        text = sys.stdin.read() if args.text == '-' else Path(args.text).read_text(encoding='utf-8')
        results = check_text(args.text, text, denylist)
    else:
        if repo is None:
            print('git のリポジトリの中で動かすか、--text を渡す', file=sys.stderr)
            return 2
        base = args.base
        if base is None:
            base = 'origin/main'
            try:
                git(repo, 'rev-parse', '--verify', '--quiet', base)
            except subprocess.CalledProcessError:
                base = 'main'
        try:
            results = check_repo(repo, base, denylist)
        except subprocess.CalledProcessError as e:
            print(f'差分を取れなかった: {e.stderr.strip()}', file=sys.stderr)
            return 2

    if args.ci:
        for r in results:
            if r.kind != '禁止語':
                print(f'{r.where}:{r.line}: {r.kind}')
        if any(r.kind == '禁止語' for r in results):
            print('禁止語がある。公開の記録に残るので、語と場所は出さない。手元で --ci を付けずに動かして探す')
    else:
        for r in results:
            print(r)
    if results:
        print(f'{len(results)} 件。直すか、わざとなら同じ行に {IGNORE_MARK} と書く', file=sys.stderr)
        return 1
    print('見つからなかった', file=sys.stderr)
    return 0


if __name__ == '__main__':
    sys.exit(main())
