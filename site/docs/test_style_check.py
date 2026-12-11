"""site/docs/style_check.py のテスト。

実行（リポジトリ直下で）:
    python3 -m unittest discover -s site/docs -p 'test_*.py' -v
"""

from __future__ import annotations

import contextlib
import io
import sys
import tempfile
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
        # かっこ・かぎかっこの中の文は数えない（長ければ 1 行の長さで分かる）
        self.assertEqual(rules('「A する。B する」と書いた'), [])
        self.assertEqual(rules('案を出した（事例は無い。筆者の案）'), [])
        self.assertEqual(rules('（事例は無い。）次の文'), ['multi-sentence'])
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
        head = '| a | b | c | d | e |\n|---|---|---|---|---|\n'
        self.assertEqual(rules(head + '| x | 長い説明を入れたセルは表に向かない | ○ | ○ | × |'), ['table-columns'])
        # 記号や短い語だけの比較の表は、列が多くてもよい
        self.assertEqual(rules(head + '| 機能の名前 | ○ | ○ | $20 | × |'), [])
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
    def test_code_length_is_advisory(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'a.md'
            path.write_text('```bash\n' + 'x' * 101 + '\n```\n', encoding='utf-8')
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(style_check.main([str(path), '--strict']), 0)
            path.write_text('1 文目。2 文目\n', encoding='utf-8')
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(style_check.main([str(path), '--strict']), 1)

    def test_folder_skips_files_not_on_site(self) -> None:
        lab = style_check.REPO_ROOT / 'lab'
        files = {f.resolve() for f in style_check.iter_markdown([str(lab)])}
        self.assertIn((lab / 'README.md').resolve(), files)
        self.assertFalse(any('skills' in f.parts or f.name == 'CLAUDE.md' for f in files))
        # ファイルを名指ししたときは、載せないファイルでも調べる
        skill = next((lab / 'typescript').rglob('SKILL.md'))
        self.assertEqual(style_check.iter_markdown([str(skill)]), [skill])
        # リポジトリの外は、exclude に当てない
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / 'CLAUDE.md').write_text('# a\n', encoding='utf-8')
            self.assertEqual(len(style_check.iter_markdown([tmp], ['*/CLAUDE.md', 'CLAUDE.md'])), 1)

    def test_exit_code(self) -> None:
        guide = str(Path(__file__).resolve().parents[2] / 'notes' / 'writing-guide.md')
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(style_check.main([guide, '--strict']), 0)


if __name__ == '__main__':
    unittest.main()
