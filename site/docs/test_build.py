"""site/docs/build.py のテスト（Node が無くても動く部分）。

実行（リポジトリ直下で）:
    python3 -m unittest discover -s site/docs -p 'test_*.py' -v
"""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))

import build  # noqa: E402

CONFIG = build.Config(
    site_name='テスト',
    site_description='',
    base='/inventory/docs/',
    origin='https://example.github.io',
    root_url='https://example.github.io/inventory/',
    repo='owner/repo',
    branch='main',
    sections=(build.Section('notes', '技術メモ'), build.Section('lab', '技術検証')),
    exclude=('*/CLAUDE.md',),
    recent=3,
)

FILES = {
    'notes/README.md',
    'notes/aws/cognito.md',
    'notes/testing/README.md',
    'notes/testing/facts/glossary.md',
    'notes/testing/images/loop.svg',
    'notes/ai-use-cases/生成AIユースケース.md',
    'lab/app/src/main.ts',
    'lab/app/CLAUDE.md',
    'learning/lecture/index.html',
}
PAGE_SLUGS = {
    'notes/README.md': 'notes',
    'notes/aws/cognito.md': 'notes/aws/cognito',
    'notes/testing/README.md': 'notes/testing',
    'notes/testing/facts/glossary.md': 'notes/testing/facts/glossary',
    'notes/ai-use-cases/生成AIユースケース.md': 'notes/ai-use-cases/生成AIユースケース',
}
DIR_SLUGS = {'notes': 'notes', 'notes/aws': 'notes/aws', 'notes/testing': 'notes/testing', 'notes/testing/facts': 'notes/testing/facts'}
PAGES = {'learning/lecture': 'https://example.github.io/inventory/lecture/'}


def linker() -> build.Linker:
    return build.Linker(CONFIG, FILES, PAGE_SLUGS, DIR_SLUGS, PAGES)


class ResolveTest(unittest.TestCase):
    def resolve(self, raw: str, src: str = 'notes/testing/README.md') -> tuple[str | None, str | None, str | None]:
        return linker().resolve(raw, src)

    def test_markdown_to_page_url_keeps_heading(self) -> None:
        new, problem, _ = self.resolve('../aws/cognito.md#前提知識')
        self.assertEqual(new, '/inventory/docs/notes/aws/cognito/#%E5%89%8D%E6%8F%90%E7%9F%A5%E8%AD%98')
        self.assertIsNone(problem)

    def test_readme_and_folder_go_to_folder_page(self) -> None:
        self.assertEqual(self.resolve('../README.md', 'notes/testing/facts/glossary.md')[0], '/inventory/docs/notes/testing/')
        self.assertEqual(self.resolve('facts/')[0], '/inventory/docs/notes/testing/facts/')
        self.assertEqual(self.resolve('../facts/', 'notes/testing/design/x.md')[0], '/inventory/docs/notes/testing/facts/')

    def test_non_document_files_go_to_github(self) -> None:
        self.assertEqual(self.resolve('../../lab/app/src/main.ts#L10')[0], 'https://github.com/owner/repo/blob/main/lab/app/src/main.ts#L10')
        self.assertEqual(self.resolve('../../lab/app/')[0], 'https://github.com/owner/repo/tree/main/lab/app')
        # サイトに載せない Markdown（CLAUDE.md など）も GitHub へ
        self.assertEqual(self.resolve('../../lab/app/CLAUDE.md')[0], 'https://github.com/owner/repo/blob/main/lab/app/CLAUDE.md')

    def test_images_are_copied_and_served_at_the_same_path(self) -> None:
        new, problem, asset = self.resolve('images/loop.svg')
        self.assertEqual(new, '/inventory/docs/notes/testing/images/loop.svg')
        self.assertEqual(asset, 'notes/testing/images/loop.svg')
        self.assertIsNone(problem)

    def test_pages_folder_goes_to_that_page(self) -> None:
        self.assertEqual(self.resolve('../../learning/lecture/index.html')[0], 'https://example.github.io/inventory/lecture/index.html')

    def test_missing_target_is_a_problem_but_still_links_somewhere(self) -> None:
        new, problem, _ = self.resolve('nothing.md')
        self.assertEqual(new, 'https://github.com/owner/repo/blob/main/notes/testing/nothing.md')
        self.assertIn('リンク先がありません', problem or '')
        self.assertIn('リポジトリの外', self.resolve('../../../x.md')[1] or '')

    def test_left_alone(self) -> None:
        for raw in ('#見出し', 'https://example.com/a.md', 'mailto:a@example.com', '//cdn.example.com/x.js', ''):
            self.assertEqual(self.resolve(raw), (None, None, None), raw)

    def test_percent_encoded_and_root_relative_paths(self) -> None:
        encoded = '../ai-use-cases/%E7%94%9F%E6%88%90AI%E3%83%A6%E3%83%BC%E3%82%B9%E3%82%B1%E3%83%BC%E3%82%B9.md'
        self.assertEqual(self.resolve(encoded)[0], '/inventory/docs/' + build.quote('notes/ai-use-cases/生成AIユースケース') + '/')
        self.assertEqual(self.resolve('/notes/aws/cognito.md')[0], '/inventory/docs/notes/aws/cognito/')


class RewriteTest(unittest.TestCase):
    def rewrite(self, text: str) -> tuple[str, list[str], set[str]]:
        return linker().rewrite(text, 'notes/testing/README.md')

    def test_link_text_with_inline_code(self) -> None:
        text, _, _ = self.rewrite('詳しくは [`glossary.md`](facts/glossary.md) を見る')
        self.assertEqual(text, '詳しくは [`glossary.md`](/inventory/docs/notes/testing/facts/glossary/) を見る')

    def test_code_is_not_rewritten(self) -> None:
        source = '\n'.join([
            '`[x](facts/glossary.md)` はそのまま',
            '```md',
            '[x](facts/glossary.md)',
            '```',
            '- [図](images/loop.svg "タイトル")',
        ])
        text, problems, assets = self.rewrite(source)
        lines = text.split('\n')
        self.assertEqual(lines[0], '`[x](facts/glossary.md)` はそのまま')
        self.assertEqual(lines[2], '[x](facts/glossary.md)')
        self.assertEqual(lines[4], '- [図](/inventory/docs/notes/testing/images/loop.svg "タイトル")')
        self.assertEqual(problems, [])
        self.assertEqual(assets, {'notes/testing/images/loop.svg'})

    def test_raw_html_links_and_images(self) -> None:
        text, _, assets = self.rewrite('<a href="images/loop.svg"><img src="images/loop.svg" width="160"></a>')
        self.assertEqual(text, '<a href="/inventory/docs/notes/testing/images/loop.svg"><img src="/inventory/docs/notes/testing/images/loop.svg" width="160"></a>')
        self.assertEqual(assets, {'notes/testing/images/loop.svg'})

    def test_problems_have_file_and_line(self) -> None:
        _, problems, _ = self.rewrite('一行目\n[x](nothing.md)')
        self.assertEqual(problems, ['notes/testing/README.md:2: リンク先がありません: nothing.md'])


class MarkdownTest(unittest.TestCase):
    def test_code_mask(self) -> None:
        lines = ['a', '````md', '```', 'b', '````', 'c', '~~~', 'd', '~~~']
        self.assertEqual(build.code_mask(lines), [False, True, True, True, True, False, True, True, True])

    def test_plain(self) -> None:
        self.assertEqual(build.plain('**太字** と `code` と [リンク](x.md)'), '太字 と code と リンク')

    def test_first_paragraph(self) -> None:
        lines = ['# 見出し', '', '| 表 |', '', '最初の段落。二文目', 'は続く。', '', '次の段落']
        self.assertEqual(build.first_paragraph(lines), '最初の段落。')

    def test_heading_label(self) -> None:
        lines = ['## 一覧', '### aws/ — AWS での実装', '### facts/ — 事実（出典つき）']
        self.assertEqual(build.heading_label(lines, 'aws'), 'AWS での実装')
        self.assertEqual(build.heading_label(lines, 'facts'), '事実（出典つき）')
        self.assertIsNone(build.heading_label(lines, 'azure'))


class RenderTest(unittest.TestCase):
    def test_front_matter(self) -> None:
        doc = build.Doc(slug='notes/aws/cognito', staged='notes/aws/cognito.md', title='題 "引用"', body='\n本文\n', src='notes/aws/cognito.md', date='2026-12-10')
        self.assertEqual(build.render(doc, CONFIG), '\n'.join([
            '---',
            'title: "題 \\"引用\\""',
            'slug: "notes/aws/cognito"',
            'editUrl: "https://github.com/owner/repo/edit/main/notes/aws/cognito.md"',
            'lastUpdated: 2026-12-10',
            '---',
            '本文',
            '',
        ]))

    def test_source_front_matter_wins(self) -> None:
        doc = build.Doc(slug='a', staged='a.md', title='自動', body='x', src='a.md', front=('title: 手書き', 'tags: [a]'))
        rendered = build.render(doc, CONFIG)
        self.assertNotIn('自動', rendered)
        self.assertIn('title: 手書き\ntags: [a]\n---', rendered)


class LastUpdatedTest(unittest.TestCase):
    """冒頭の案内を足しただけのコミットを、最終更新日に数えない。"""

    INTRO = '> - **結論**: 使う。\n>   続き。\n> - **読むとき**: 選ぶとき。\n> - **判断ガイド**: [認証](../guides/auth.md)\n'

    def test_intro_only_commit_is_not_counted(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'notes').mkdir()

            def commit(day: str, **texts: str) -> None:
                for name, text in texts.items():
                    (root / 'notes' / f'{name}.md').write_text(text, encoding='utf-8')
                env = {**os.environ, 'GIT_AUTHOR_DATE': f'{day}T12:00:00Z', 'GIT_COMMITTER_DATE': f'{day}T12:00:00Z'}
                user = ('-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false')
                for args in (('add', '.'), (*user, 'commit', '-qm', 'x')):
                    subprocess.run(['git', *args], cwd=root, check=True, env=env)

            subprocess.run(['git', 'init', '-q'], cwd=root, check=True)
            quote = '> **考察**。\n> - 元の引用\n'
            commit('2026-12-01', same=f'# A\n\n{quote}\n本文\n', body='# B\n\n本文\n', quote=f'# C\n\n{quote}', empty='')
            commit(
                '2026-12-05', same=f'# A\n\n{self.INTRO}\n{quote}\n本文\n', body=f'# B\n\n{self.INTRO}\n直した本文\n',
                quote='# C\n\n' + quote.replace('元の', '直した'), empty=self.INTRO,
            )
            with mock.patch.object(build, 'REPO_ROOT', root):
                dates = build.last_updated(['notes'])
        self.assertEqual(dates['notes/same.md'], '2026-12-01')
        self.assertEqual(dates['notes/body.md'], '2026-12-05')
        self.assertEqual(dates['notes/quote.md'], '2026-12-05')
        self.assertIn('notes/empty.md', dates)  # 本文が変わったコミットがなくても日付は付く


class BuilderTest(unittest.TestCase):
    """小さなリポジトリを作って、文書の組み立て・一覧ページ・サイドバーを確かめる。"""

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        files = {
            'notes/README.md': '# notes\n\n### aws/ — AWS での実装\n',
            'notes/aws/cognito.md': '---\ntags: [aws]\n---\n# Cognito の SPA\n\n<!-- github-only -->\nGitHub だけ\n<!-- /github-only -->\n本文。[入口](../README.md)\n[壊れた](nothing.md)\n',
            'notes/testing/README.md': '# テスト\n\nテストの考え方をまとめたフォルダー。詳しくは下。\n',
            'notes/testing/facts/glossary.md': '# 用語集\n',
            'notes/no-heading.md': '見出しのない文書\n',
            'notes/CLAUDE.md': '# 載せない\n',
            'site/docs/index.md': '# トップ\n\n<!-- github-only -->\nGitHub だけ\n<!-- /github-only -->\n[用語](../../notes/testing/facts/glossary.md)\n\n<!-- auto:recent -->\n',
        }
        for path, text in files.items():
            (root / path).parent.mkdir(parents=True, exist_ok=True)
            (root / path).write_text(text, encoding='utf-8')
        self.saved_root = build.REPO_ROOT
        build.REPO_ROOT = root
        dates = {'notes/aws/cognito.md': '2026-12-10', 'notes/testing/facts/glossary.md': '2026-12-01', 'notes/README.md': '2026-12-11'}
        self.builder = build.Builder(CONFIG, set(files), dates, {})

    def tearDown(self) -> None:
        build.REPO_ROOT = self.saved_root
        self.tmp.cleanup()

    def test_documents_and_titles(self) -> None:
        docs = {d.staged: d for d in self.builder.all_docs()}
        self.assertNotIn('notes/CLAUDE.md', docs)
        self.assertEqual(docs['notes/README.md'].title, '技術メモ')  # 分野の入口は docs.json の名前
        self.assertEqual(docs['notes/aws/cognito.md'].title, 'Cognito の SPA')
        self.assertNotIn('# Cognito の SPA', docs['notes/aws/cognito.md'].body)  # 見出しはタイトルになるので消す
        self.assertIn('[入口](/inventory/docs/notes/)', docs['notes/aws/cognito.md'].body)
        self.assertNotIn('GitHub だけ', docs['notes/aws/cognito.md'].body)
        # 行番号は元のファイルの行（先頭の情報・消した見出しも数える）
        self.assertEqual(self.builder.problems, ['notes/aws/cognito.md:10: リンク先がありません: nothing.md'])
        self.assertEqual(docs['notes/no-heading.md'].title, 'no-heading')
        # README のないフォルダには一覧ページを作り、呼び名は親の README の見出しから取る
        self.assertEqual(docs['notes/aws/index.md'].title, 'AWS での実装')
        self.assertEqual(docs['notes/testing/facts/index.md'].title, 'facts')
        self.assertIn('[用語集](/inventory/docs/notes/testing/facts/glossary/)', docs['notes/testing/facts/index.md'].body)

    def test_top_page(self) -> None:
        top = self.builder.top_doc()
        self.assertEqual(top.title, 'トップ')
        self.assertNotIn('GitHub だけ', top.body)
        self.assertIn('[用語](/inventory/docs/notes/testing/facts/glossary/)', top.body)
        # 最近の更新は日付の新しい順。分野の入口（notes/README.md）は出さない
        recent = [line for line in top.body.split('\n') if line.startswith('- 20')]
        self.assertEqual(recent, [
            '- 2026-12-10 [Cognito の SPA](/inventory/docs/notes/aws/cognito/)（技術メモ）',
            '- 2026-12-01 [用語集](/inventory/docs/notes/testing/facts/glossary/)（技術メモ）',
        ])

    def test_sidebar(self) -> None:
        sidebar = self.builder.sidebar()
        self.assertEqual(sidebar[0]['link'], '/')
        notes = sidebar[1]
        self.assertEqual(notes['label'], '技術メモ')
        self.assertEqual(notes['items'][0], {'label': '概要', 'slug': 'notes'})
        labels = [item.get('label') for item in notes['items'][1:]]
        self.assertEqual(labels, ['AWS での実装', 'テスト', None])  # フォルダ（名前順）→ 文書
        self.assertEqual(sidebar[-1]['link'], 'https://example.github.io/inventory/')


if __name__ == '__main__':
    unittest.main()
