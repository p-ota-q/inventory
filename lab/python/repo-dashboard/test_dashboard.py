"""dashboard.py のテスト。ネットワークには出ない。

python3 -m unittest discover -s lab/python/repo-dashboard -p 'test_*.py'
"""

from __future__ import annotations

import sys
import unittest
from datetime import date, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import dashboard as d  # noqa: E402

TODAY = date(2026, 12, 12)
NOW = datetime(2026, 12, 12, 9, 0, tzinfo=d.JST)


def doc(path: str, researched: date | None, title: str = "文書") -> d.DocInfo:
    return d.DocInfo(path, title, researched, date(2026, 12, 1))


class ResearchedDateTest(unittest.TestCase):
    def test_reads_first_date(self) -> None:
        text = "> 調べた日: 2026-12-03（9 節は 2026-12-12）\n調べた日: 2025-01-01"
        self.assertEqual(d.researched_date(text), date(2026, 12, 3))

    def test_full_width_colon(self) -> None:
        self.assertEqual(d.researched_date("調べた日：2026-01-02"), date(2026, 1, 2))

    def test_missing_or_invalid(self) -> None:
        self.assertIsNone(d.researched_date("更新日: 2026-01-02"))
        self.assertIsNone(d.researched_date("調べた日: 2026-13-40"))


class TitleTest(unittest.TestCase):
    def test_skips_code_block(self) -> None:
        text = "```markdown\n# コードの中\n```\n# 本当の題\n"
        self.assertEqual(d.title_of(text, "x.md"), "本当の題")

    def test_fallback(self) -> None:
        self.assertEqual(d.title_of("本文だけ", "x.md"), "x.md")


class FreshnessTest(unittest.TestCase):
    def test_boundaries(self) -> None:
        self.assertEqual(d.freshness(doc("a.md", TODAY), TODAY), ("new", 0))
        just_stale = TODAY.toordinal() - d.STALE_DAYS
        self.assertEqual(d.freshness(doc("a.md", date.fromordinal(just_stale)), TODAY)[0], "stale")
        self.assertEqual(d.freshness(doc("a.md", date.fromordinal(just_stale + 1)), TODAY)[0], "new")
        just_old = TODAY.toordinal() - d.OLD_DAYS
        self.assertEqual(d.freshness(doc("a.md", date.fromordinal(just_old)), TODAY)[0], "old")

    def test_no_date(self) -> None:
        self.assertIsNone(d.freshness(doc("a.md", None), TODAY))


class IncludedTest(unittest.TestCase):
    sections = ["notes", "lab"]
    exclude = ["*/CLAUDE.md", "*/node_modules/*"]

    def test_rules(self) -> None:
        self.assertTrue(d.included("notes/a/b.md", self.sections, self.exclude))
        self.assertFalse(d.included("notes/a/b.txt", self.sections, self.exclude))
        self.assertFalse(d.included("notesx/b.md", self.sections, self.exclude))
        self.assertFalse(d.included("lab/x/CLAUDE.md", self.sections, self.exclude))
        self.assertFalse(d.included("lab/x/node_modules/y/README.md", self.sections, self.exclude))

    def test_real_config_loads(self) -> None:
        sections, exclude = d.load_docs_config()
        self.assertIn("notes", sections)
        self.assertIsInstance(exclude, list)


class DocsUrlTest(unittest.TestCase):
    def test_index_is_folder(self) -> None:
        self.assertEqual(d.docs_url("notes/aws/README.md"), "../docs/notes/aws/")

    def test_page_and_quote(self) -> None:
        self.assertEqual(d.docs_url("notes/a b/c.md"), "../docs/notes/a%20b/c/")
        self.assertTrue(d.docs_url("notes/ai/生成.md").startswith("../docs/notes/ai/%E7%94%9F"))


class ChecklistAndRefsTest(unittest.TestCase):
    def test_checklist(self) -> None:
        body = "- [x] 済\n- [ ] まだ\n  * [X] 子\n本文の [x] は数えない\n```\n- [ ] in code\n```"
        # コードブロックの中は区別しない（課題の本文では使わないので割り切る）
        self.assertEqual(d.checklist(body), (2, 4))
        self.assertEqual(d.checklist(""), (0, 0))

    def test_refs(self) -> None:
        body = "Refs #33\nCloses: #5 と fixes #33、#7 は数えない"
        self.assertEqual(d.refs(body), [33, 5])


class ApiParseTest(unittest.TestCase):
    raw_issue = {
        "number": 33,
        "title": "課題",
        "html_url": "https://github.com/o/r/issues/33",
        "labels": [{"name": "autonomous"}],
        "body": "- [x] a\n- [ ] b",
        "created_at": "2026-12-11T20:00:00Z",
        "updated_at": "2026-12-11T15:30:00Z",
    }
    raw_pr = {
        "number": 34,
        "title": "PR",
        "html_url": "https://github.com/o/r/pull/34",
        "pull_request": {},
        "draft": True,
        "body": "Refs #33",
        "created_at": "2026-12-10T00:00:00Z",
    }

    def test_split_and_dates(self) -> None:
        issues, pulls = d.split_open([self.raw_issue, self.raw_pr])
        self.assertEqual([i.number for i in issues], [33])
        self.assertEqual([p.number for p in pulls], [34])
        # UTC の 15:30 は日本時間で翌日
        self.assertEqual(issues[0].updated, date(2026, 12, 12))
        self.assertEqual((issues[0].done, issues[0].total), (1, 2))
        self.assertTrue(pulls[0].draft)
        self.assertEqual(pulls[0].refs, [33])

    def test_recent_merged(self) -> None:
        raws = [
            {"number": 1, "title": "古い", "merged_at": "2026-11-01T00:00:00Z"},
            {"number": 2, "title": "閉じただけ", "merged_at": None},
            {"number": 3, "title": "新しい", "merged_at": "2026-12-11T00:00:00Z"},
            {"number": 4, "title": "同じ日", "merged_at": "2026-12-11T01:00:00Z"},
        ]
        merged = d.recent_merged(raws, TODAY)
        self.assertEqual([m.number for m in merged], [4, 3])


class RenderTest(unittest.TestCase):
    def gh(self) -> d.GitHubData:
        issues, pulls = d.split_open([ApiParseTest.raw_issue, ApiParseTest.raw_pr])
        return d.GitHubData(issues=issues, pulls=pulls, merged=[])

    def test_escapes_titles(self) -> None:
        gh = self.gh()
        gh.issues[0].title = '<script>alert("x")</script>'
        page = d.render([], gh, TODAY, NOW, "o/r")
        self.assertNotIn("<script>alert", page)
        self.assertIn("&lt;script&gt;", page)

    def test_only_safe_links(self) -> None:
        self.assertEqual(d.link("javascript:alert(1)", "x"), "x")
        self.assertIn('href="https://example.com/"', d.link("https://example.com/", "x"))

    def test_sections_and_progress(self) -> None:
        docs = [
            doc("notes/old.md", date(2026, 1, 1), "古い文書"),
            doc("notes/new.md", date(2026, 12, 1), "新しい文書"),
            doc("notes/none.md", None),
        ]
        page = d.render(docs, self.gh(), TODAY, NOW, "o/r", "0123456789abcdef")
        self.assertIn("自動で進めている作業", page)
        self.assertIn("1 / 2", page)
        self.assertIn("下書き", page)
        self.assertIn("課題: #33 課題", page)
        # 見直しどきの欄に古い文書が出て、新しい文書はたたんだ一覧に出る
        review = page.split("<h2>見直しどきの文書</h2>")[1].split("</section>")[0]
        self.assertIn("古い文書", review)
        self.assertNotIn("新しい文書", review)
        self.assertIn("1 件を開く", page)
        self.assertIn("「調べた日」の無い文書 1 件", page)
        self.assertIn("コミット 0123456", page)

    def test_offline_and_error(self) -> None:
        self.assertIn("--offline", d.render([], None, TODAY, NOW, "o/r"))
        page = d.render([], d.GitHubData(error="読めなかった"), TODAY, NOW, "o/r")
        self.assertIn("読めなかった", page)
        self.assertNotIn("開いている PR</h2>", page)


if __name__ == "__main__":
    unittest.main()
