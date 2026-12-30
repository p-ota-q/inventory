"""check_public.py のテスト。

鍵や IP の見本は、このファイル自体が引っかからないよう、文字をつないで作る。
"""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import check_public as cp  # noqa: E402

DOT = '.'


def ip(*parts: int) -> str:
    return DOT.join(str(p) for p in parts)


def kinds(line: str, deny: list[str] | None = None) -> list[str]:
    return [k for k, _ in cp.check_line(line, deny or [])]


class CheckLineTest(unittest.TestCase):
    def test_ip(self) -> None:
        self.assertEqual(kinds('server ' + ip(10, 0, 0, 5)), ['IP アドレス'])
        self.assertEqual(kinds('tailnet ' + ip(100, 64, 1, 2)), ['IP アドレス'])
        # localhost・説明用の範囲・ポート付きの localhost は通す
        self.assertEqual(kinds('http://' + ip(127, 0, 0, 1) + ':8080'), [])
        self.assertEqual(kinds('bind ' + ip(0, 0, 0, 0)), [])
        self.assertEqual(kinds('例 ' + ip(192, 0, 2, 10)), [])
        # 版の番号やありえない数は IP ではない
        self.assertEqual(kinds('v' + ip(1, 2, 3, 4)), [])
        self.assertEqual(kinds('1.2.3.4.5'), [])
        self.assertEqual(kinds(ip(300, 1, 1, 1)), [])

    def test_local_path(self) -> None:
        self.assertEqual(kinds('/ho' + 'me/taro/work'), ['手元のパス'])
        self.assertEqual(kinds('/Us' + 'ers/hanako/Desktop'), ['手元のパス'])
        self.assertEqual(kinds('C:' + '\\Users\\taro\\src'), ['手元のパス'])
        self.assertEqual(kinds('C:/' + 'Users/taro/src'), ['手元のパス'])
        # 置き換えた名前・変数は通す
        self.assertEqual(kinds('/ho' + 'me/user/work'), [])
        self.assertEqual(kinds('/ho' + 'me/runner/work'), [])
        self.assertEqual(kinds('C:' + '\\Users\\<名前>\\src'), [])
        self.assertEqual(kinds('/Us' + 'ers/$USER/x'), [])
        self.assertEqual(kinds('C:' + '\\Users\\%USERNAME%\\x'), [])

    def test_email(self) -> None:
        self.assertEqual(kinds('連絡は taro' + '@' + 'corp.co.jp'), ['メールアドレス'])
        self.assertEqual(kinds('a' + '@' + 'example.com'), [])
        self.assertEqual(kinds('noreply' + '@' + 'anthropic.com'), [])
        self.assertEqual(kinds('1+x' + '@' + 'users.noreply.github.com'), [])
        self.assertEqual(kinds('git' + '@' + 'github.com:o/r.git'), [])
        self.assertEqual(kinds('Signed-off-by: dependabot[bot] <support' + '@' + 'github.com>'), [])
        self.assertEqual(kinds('taro' + '@' + 'github.com'), ['メールアドレス'])
        self.assertEqual(kinds('npm i vitest' + '@' + '5.1.2'), [])

    def test_tailnet(self) -> None:
        self.assertEqual(kinds('ssh my-pc.tail1234' + '.ts.net'), ['Tailscale の名前'])

    def test_secrets(self) -> None:
        self.assertEqual(kinds('AKIA' + 'ABCDEFGHIJKLMNOP'), ['AWS のアクセスキー'])
        self.assertEqual(kinds('ghp_' + 'a' * 36), ['GitHub のトークン'])
        self.assertEqual(kinds('github_pat_' + 'A1' * 20), ['GitHub のトークン'])
        self.assertEqual(kinds('sk-ant-' + 'api03-' + 'x' * 30), ['Anthropic の API キー'])
        self.assertEqual(kinds('xox' + 'b-123456789012-abc'), ['Slack のトークン'])
        self.assertEqual(kinds('AIza' + 'B' * 35), ['Google の API キー'])
        self.assertEqual(kinds('-----BEGIN ' + 'OPENSSH PRIVATE KEY-----'), ['秘密鍵'])
        # 結果に鍵の全体を出さない
        _, shown = cp.check_line('ghp_' + 'a' * 36, [])[0]
        self.assertLess(len(shown), 10)

    def test_denylist_and_ignore(self) -> None:
        self.assertEqual(kinds('Acme 社の案件', ['acme']), ['禁止語'])
        # 禁止語は、public-ok を書いても飛ばさない。全角と半角も同じに扱う
        self.assertEqual(kinds('Acme 社の案件 public-ok', ['acme']), ['禁止語'])
        self.assertEqual(kinds('ＡＣＭＥ 社の案件', ['acme']), ['禁止語'])
        self.assertEqual(kinds(ip(10, 1, 1, 1) + ' public-ok'), [])


class ParseDiffTest(unittest.TestCase):
    def test_added_lines_with_numbers(self) -> None:
        diff = '\n'.join(
            [
                'diff --git a/x.md b/x.md',
                '--- a/x.md',
                '+++ b/x.md',
                '@@ -3,0 +4,2 @@',
                '+one',
                '+two',
                '@@ -10 +12 @@',
                '-old',
                '+new',
                'diff --git a/gone.md b/gone.md',
                '--- a/gone.md',
                '+++ /dev/null',
                '@@ -1 +0,0 @@',
                '-bye',
            ]
        )
        self.assertEqual(cp.parse_diff(diff), [('x.md', 4, 'one'), ('x.md', 5, 'two'), ('x.md', 12, 'new')])


class RepoTest(unittest.TestCase):
    def test_diff_and_untracked_and_denylist(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            repo = Path(tmp)
            env = {**os.environ, 'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@example.com',
                   'GIT_COMMITTER_NAME': 't', 'GIT_COMMITTER_EMAIL': 't@example.com'}

            def run(*args: str) -> None:
                subprocess.run(['git', '-C', str(repo), *args], check=True, capture_output=True, env=env)

            run('init', '-q', '-b', 'main')
            (repo / 'a.md').write_text('ok\n', encoding='utf-8')
            run('add', '.')
            run('commit', '-qm', 'base')
            run('checkout', '-qb', 'work')
            (repo / 'a.md').write_text('ok\nserver ' + ip(10, 2, 3, 4) + '\n', encoding='utf-8')
            run('commit', '-qam', 'change')
            (repo / 'new.md').write_text('Acme の話\n', encoding='utf-8')
            (repo / '.git' / 'info' / 'public-denylist').write_text('# 自分だけの禁止語\nacme\n', encoding='utf-8')

            results = cp.check_repo(repo, 'main', cp.load_denylist(repo))
            self.assertEqual(
                [(r.where, r.line, r.kind) for r in results],
                [('a.md', 2, 'IP アドレス'), ('new.md', 1, '禁止語')],
            )

            # ファイルの名前と、コミットメッセージも見る
            (repo / 'new.md').rename(repo / 'acme.md')
            run('add', '.')
            run('commit', '-qm', 'acme のメモ')
            self.assertEqual(
                [r.where for r in cp.check_repo(repo, 'main', ['acme'])],
                ['a.md', 'acme.md', 'ファイルの名前', 'コミットメッセージ'],
            )


class CiTest(unittest.TestCase):
    def test_secret_words_are_not_shown(self) -> None:
        out = subprocess.run(
            [sys.executable, str(Path(cp.__file__)), '--ci', '--text', '-'],
            input='Acme の話\nserver ' + ip(10, 2, 3, 4) + '\n',
            env={**os.environ, 'PRIVATE_WORDS': 'x, acme ,'},
            capture_output=True, text=True, encoding='utf-8',
        )
        shown = out.stdout + out.stderr
        self.assertEqual(out.returncode, 1)
        self.assertIn('禁止語がある', shown)
        self.assertIn('-:2: IP アドレス', shown)
        self.assertNotIn('acme', shown.lower())
        self.assertNotIn('-:1', shown)
        self.assertNotIn(ip(10, 2, 3, 4), shown)


if __name__ == '__main__':
    unittest.main()
