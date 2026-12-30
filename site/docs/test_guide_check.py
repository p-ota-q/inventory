"""site/docs/guide_check.py のテスト。

実行（リポジトリ直下で）:
    python3 -m unittest discover -s site/docs -p 'test_*.py' -v
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import guide_check  # noqa: E402

INTRO = '> - **結論**: 使う。\n> - **読むとき**: 選ぶとき。\n> - **判断ガイド**: [認証](../../guides/auth.md)\n'


def repo(**changes: str | None) -> dict[str, str]:
    """決まりを守った小さな文書の集まり。changes で差し替える（None なら消す）。"""
    texts: dict[str, str | None] = {
        'guides/README.md': '# 判断ガイド\n\n[認証](auth.md)\n',
        'guides/auth.md': '# 認証\n\n[SPA](../notes/web/spa.md#まとめ)・[記事](../articles/%E8%A8%98%E4%BA%8B.md)\n',
        'notes/README.md': '# notes\n',
        'notes/web/spa.md': f'# SPA\n\n{INTRO}\n> **考察**。元からある引用。\n\n本文。\n',
        'articles/記事.md': '# 記事\n',
    }
    texts.update(changes)
    return {path: text for path, text in texts.items() if text is not None}


class GuideCheckTest(unittest.TestCase):
    def assert_problem(self, texts: dict[str, str], *expected: str) -> None:
        problems = guide_check.check(texts)
        self.assertEqual(len(problems), len(expected), problems)
        for problem, part in zip(problems, expected):
            self.assertIn(part, problem)

    def test_clean(self) -> None:
        # 分野の入口と記事には案内が要らない。リンクは見出し付き・URL の符号化でもよい
        self.assert_problem(repo())

    def test_new_document_without_link_and_intro(self) -> None:
        texts = repo(**{'notes/web/new.md': '# 新しい\n\n本文。\n'})
        self.assert_problem(texts, 'どの判断ガイド', '「結論・読むとき・判断ガイド」がありません')

    def test_link_in_code_is_not_counted(self) -> None:
        texts = repo(**{'guides/auth.md': '# 認証\n\n[記事](../articles/記事.md)\n\n```text\n[SPA](../notes/web/spa.md)\n```\n'})
        self.assert_problem(texts, 'どの判断ガイド', 'この文書へのリンクがありません')

    def test_intro_must_be_at_the_top(self) -> None:
        texts = repo(**{'notes/web/spa.md': f'# SPA\n\n本文。\n\n{INTRO}'})
        self.assert_problem(texts, '冒頭の案内')

    def test_document_without_heading(self) -> None:
        self.assert_problem(repo(**{'notes/web/spa.md': f'{INTRO}\n本文。\n'}))

    def test_intro_points_to_a_wrong_guide(self) -> None:
        for dest in ('README.md', 'nothing.md'):
            texts = repo(**{'notes/web/spa.md': '# SPA\n\n' + INTRO.replace('auth.md', dest)})
            self.assert_problem(texts, '分野別のガイドを指していません')

    def test_guide_missing_from_top(self) -> None:
        self.assert_problem(repo(**{'guides/README.md': '# 判断ガイド\n'}), '目次')

    def test_top_is_required(self) -> None:
        self.assert_problem(repo(**{'guides/README.md': None}), '目次がありません')


if __name__ == '__main__':
    unittest.main()
