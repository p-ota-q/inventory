"""site/docs/style_check.py のテスト。

実行（リポジトリ直下で）:
    python3 -m unittest discover -s site/docs -p 'test_*.py' -v
"""

from __future__ import annotations

import contextlib
import io
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import style_check  # noqa: E402


def rules(text: str) -> list[str]:
    return [f.rule for f in style_check.check_text('a.md', text)]


class CheckTextTest(unittest.TestCase):
    def test_clean_document(self) -> None:
        text = '\n'.join([
            '# タイトル',
            '',
            '短い文。',
            'もう 1 文。',
            '',
            '- 項目',
            '  - 子の項目',
            '',
            '| 案 | 評価 |',
            '|---|---|',
            '| メモリ | 妥協案 |',
            '',
            '```bash',
            'echo ok',
            '```',
            '',
            '[公式ドキュメント](https://example.com/very/long/path)',
        ])
        self.assertEqual(rules(text), [])

    def test_multi_sentence(self) -> None:
        self.assertEqual(rules('1 文目。2 文目'), ['multi-sentence'])
        self.assertEqual(rules('- **大事。**次の文'), ['multi-sentence'])
        # 文の終わりの閉じかっこ・引用されたの句点は数えない
        self.assertEqual(rules('（括弧の中で終わる。）'), [])
        self.assertEqual(rules('句点（。）のあとで改行する'), [])
        # コードの中の句点は数えない
        self.assertEqual(rules('`a。b` を使う'), [])

    def test_line_length_ignores_link_urls(self) -> None:
        self.assertEqual(rules('あ' * 121), ['line-length'])
        self.assertEqual(rules('[' + 'あ' * 100 + '](https://example.com/' + 'x' * 100 + ')'), [])

    def test_list_depth(self) -> None:
        self.assertEqual(rules('- a\n  - b\n    - c'), ['list-depth'])
        self.assertEqual(rules('1. a\n   - b'), [])
        # 入れ子を抜けたら数え直す
        self.assertEqual(rules('- a\n  - b\n- c\n  - d'), [])

    def test_table(self) -> None:
        self.assertEqual(rules('| a | b | c | d | e |\n|---|---|---|---|---|'), ['table-columns'])
        self.assertEqual(rules('| a | ' + 'あ' * 51 + ' |\n|---|---|'), ['table-cell'])

    def test_heading(self) -> None:
        self.assertEqual(rules('## ' + 'あ' * 31), ['heading-length'])
        # フォルダの呼び名に使う見出しは長くてもよい
        self.assertEqual(rules('### cross-tool-knowledge/ — ツールをまたいだ情報の見つけやすさ'), [])

    def test_code(self) -> None:
        self.assertEqual(rules('```\nnotes/\n```'), ['code-lang'])
        self.assertEqual(rules('```bash\n' + 'x' * 101 + '\n```'), ['code-length'])
        # Mermaid の長い行と、コードの中の文は見ない
        self.assertEqual(rules('```mermaid\n' + 'x' * 200 + '\n```'), [])
        self.assertEqual(rules('```text\nあ。い。\n```'), [])

    def test_bare_url(self) -> None:
        self.assertEqual(rules('公式: https://example.com'), ['bare-url'])
        self.assertEqual(rules('<https://example.com>'), [])
        self.assertEqual(rules('`https://example.com`'), [])

    def test_comments_are_skipped(self) -> None:
        self.assertEqual(rules('<!-- github-only -->\n> 1 文目。2 文目\n<!-- /github-only -->'), ['multi-sentence'])
        self.assertEqual(rules('<!--\n1 文目。2 文目\n-->'), [])


class MainTest(unittest.TestCase):
    def test_exit_code(self) -> None:
        guide = str(Path(__file__).resolve().parents[2] / 'notes' / 'writing-guide.md')
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(style_check.main([guide, '--strict']), 0)


if __name__ == '__main__':
    unittest.main()
