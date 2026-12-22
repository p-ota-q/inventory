"""dashboard.py のテスト。ネットワークには出ない。

python3 -m unittest discover -s lab/python/repo-dashboard -p 'test_*.py'
"""

from __future__ import annotations

import os
import re
import subprocess
import sys
import tempfile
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

    def test_falls_back_to_updated(self) -> None:
        # 調べた日が無ければ、Git の最終更新日（doc() では 2026-12-01）で測る
        self.assertEqual(d.freshness(doc("a.md", None), TODAY), ("new", 11))
        old = d.DocInfo("a.md", "文書", None, date(2026, 1, 1))
        self.assertEqual(d.freshness(old, TODAY)[0], "old")

    def test_no_date(self) -> None:
        self.assertIsNone(d.freshness(d.DocInfo("a.md", "文書", None, None), TODAY))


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


class GitDatesTest(unittest.TestCase):
    """日本語のファイル名でも、Git の日付が取れること。手元に作った使い捨てのリポジトリで確かめる。"""

    def test_non_ascii_paths(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)

            def run(*args: str) -> None:
                subprocess.run(["git", *args], cwd=root, check=True, capture_output=True)

            run("init", "-q")
            (root / "notes").mkdir()
            (root / "notes" / "生成AI.md").write_text("# 題\n", encoding="utf-8")
            (root / "notes" / "a.md").write_text("# 題\n", encoding="utf-8")
            run("add", ".")
            env_date = "2026-12-10T12:00:00+09:00"
            subprocess.run(
                ["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "-m", "x"],
                cwd=root, check=True, capture_output=True,
                env={**os.environ, "GIT_AUTHOR_DATE": env_date, "GIT_COMMITTER_DATE": env_date},
            )
            original = d.REPO_ROOT
            d.REPO_ROOT = root
            try:
                paths = ["notes/a.md", "notes/生成AI.md"]
                self.assertEqual(d.last_commit_dates(paths)["notes/生成AI.md"], date(2026, 12, 10))
                self.assertIn("notes/生成AI.md", d.added_dates(paths, date(2026, 12, 5)))
            finally:
                d.REPO_ROOT = original


class BodyChangedTest(unittest.TestCase):
    def test_intro_lines_are_not_counted(self) -> None:
        for line in ("> - **結論**: 使う。", ">   続き。", ""):
            self.assertIsNone(re.search(d.BODY_CHANGED, line), line)
        for line in ("本文", "> 引用", "> - 引用の中の項目", ">"):
            self.assertIsNotNone(re.search(d.BODY_CHANGED, line), line)

    def test_same_as_docs_site(self) -> None:
        """ドキュメントサイトと同じ数え方をする。"""
        build = (d.REPO_ROOT / "site" / "docs" / "build.py").read_text(encoding="utf-8")
        self.assertIn(f"BODY_CHANGED = r'{d.BODY_CHANGED}'", build)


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

    def test_recent_closed_skips_pulls(self) -> None:
        raws = [
            {"number": 5, "title": "閉じた課題", "closed_at": "2026-12-10T00:00:00Z"},
            {"number": 6, "title": "閉じた PR", "closed_at": "2026-12-10T00:00:00Z", "pull_request": {}},
            {"number": 7, "title": "前の週", "closed_at": "2026-12-01T00:00:00Z"},
        ]
        self.assertEqual([i.number for i in d.recent_closed(raws, TODAY)], [5])


class NoteTest(unittest.TestCase):
    def test_prefers_next_section(self) -> None:
        body = "着手しました。\n\n## 終えたこと\n\n- A\n\n## 次にやること\n\n- `B` を **直す**\n- C\n\n## 確かめたいこと\n\nなし\n\n---\n_署名_"
        self.assertEqual(d.summarize_comment(body), "B を 直す C")

    def test_head_and_limit(self) -> None:
        body = "# 見出し\n```\nコード\n```\n" + "あ" * 300 + "\n---\n署名"
        text = d.summarize_comment(body, limit=20)
        self.assertTrue(text.startswith("見出し あ"))
        self.assertEqual(len(text), 20)
        self.assertTrue(text.endswith("…"))

    def test_latest_per_issue(self) -> None:
        raws = [
            {"issue_url": "https://api.github.com/repos/o/r/issues/45", "created_at": "2026-12-11T00:00:00Z", "body": "古い"},
            {"issue_url": "https://api.github.com/repos/o/r/issues/45", "created_at": "2026-12-12T00:00:00Z", "body": "新しい"},
            {"issue_url": "https://api.github.com/repos/o/r/issues/46", "created_at": "2026-12-10T00:00:00Z", "body": "別"},
            {"issue_url": "なにか", "created_at": "2026-12-12T00:00:00Z", "body": "無視"},
        ]
        notes = d.latest_notes(raws)
        self.assertEqual(set(notes), {45, 46})
        self.assertEqual(notes[45].text, "新しい")
        self.assertEqual(notes[45].day, date(2026, 12, 12))


class HistoryTest(unittest.TestCase):
    def test_parse_drops_bad_points(self) -> None:
        text = (
            '{"points": [{"date": "2026-12-10", "issues": 3, "pulls": null, "stale_docs": 1, "extra": "x"},'
            ' {"date": "だめ", "issues": 1}, {"date": "2026-12-11", "issues": -1},'
            ' {"date": "2026-12-11", "issues": true}, "文字"]}'
        )
        self.assertEqual(
            d.parse_history(text), [{"date": "2026-12-10", "issues": 3, "pulls": None, "stale_docs": 1}]
        )
        with self.assertRaises(ValueError):
            d.parse_history("[]")

    def test_add_point_replaces_today_and_trims(self) -> None:
        # HISTORY_DAYS 日前の分は捨てる（今日を含めて HISTORY_DAYS 日分を残す）
        too_old = date.fromordinal(TODAY.toordinal() - d.HISTORY_DAYS).isoformat()
        history = [
            {"date": too_old, "issues": 1, "pulls": 1, "stale_docs": 1},
            {"date": "2026-12-11", "issues": 2, "pulls": 2, "stale_docs": 2},
            {"date": "2026-12-12", "issues": 9, "pulls": 9, "stale_docs": 9},
        ]
        today = {"date": "2026-12-12", "issues": 3, "pulls": 3, "stale_docs": 3}
        result = d.add_point(history, today, TODAY)
        self.assertEqual([p["date"] for p in result], ["2026-12-11", "2026-12-12"])
        self.assertEqual(result[-1]["issues"], 3)

    def test_load_without_url_or_not_https(self) -> None:
        self.assertEqual(d.load_history(None), ([], None))
        points, note = d.load_history("http://example.com/history.json")
        self.assertEqual(points, [])
        self.assertIn("https", note or "")

    def test_metrics_point(self) -> None:
        self.assertEqual(
            d.metrics_point(TODAY, None, 2), {"date": "2026-12-12", "issues": None, "pulls": None, "stale_docs": 2}
        )

    def test_sparkline(self) -> None:
        points = [
            {"date": "2026-12-10", "issues": 4, "pulls": None, "stale_docs": 0},
            {"date": "2026-12-12", "issues": 6, "pulls": None, "stale_docs": 0},
        ]
        svg = d.sparkline(points, "issues", "開いている課題")
        self.assertIn("<polyline", svg)
        self.assertIn("前回から +2", svg)
        self.assertIn("<title>2026-12-10: 4</title>", svg)
        self.assertIn("まだ記録がありません", d.sparkline(points, "pulls", "開いている PR"))
        one = d.sparkline(points[:1], "issues", "開いている課題")
        self.assertNotIn("<polyline", one)
        self.assertIn("あすから線になる", one)


class RenderTest(unittest.TestCase):
    def gh(self) -> d.GitHubData:
        issues, pulls = d.split_open([ApiParseTest.raw_issue, ApiParseTest.raw_pr])
        return d.GitHubData(issues=issues, pulls=pulls, merged=[])

    def test_waiting_pr_and_note_on_autonomous(self) -> None:
        gh = self.gh()
        gh.pulls[0].draft = False
        gh.notes = {33: d.Note(TODAY, "次は B を直す")}
        page = d.render([], gh, TODAY, NOW, "o/r")
        work = page.split("<h2>自動で進めている作業</h2>")[1].split("</section>")[0]
        self.assertIn("確認待ち", work)
        self.assertIn("#34 PR", work)
        self.assertIn("最後のメモ（2026-12-12）", work)
        self.assertIn("次は B を直す", work)
        self.assertIn('<div class="value">1</div><div class="label">確認待ちの PR', page)

    def test_retro(self) -> None:
        gh = self.gh()
        gh.merged = [d.Item(50, "マージした", "https://github.com/o/r/pull/50", True, merged=TODAY)]
        gh.closed = [d.Item(51, "閉じた", "https://github.com/o/r/issues/51", False, closed=TODAY)]
        added = d.DocInfo("notes/n.md", "足した文書", None, TODAY, TODAY)
        older = d.DocInfo("notes/o.md", "前からの文書", None, TODAY, date(2026, 11, 1))
        page = d.render([added, older], gh, TODAY, NOW, "o/r")
        retro = page.split("のふりかえり</h2>")[1].split("</section>")[0]
        self.assertIn("マージした PR（1）", retro)
        self.assertIn("閉じた課題（1）", retro)
        self.assertIn("足した文書（1）", retro)
        self.assertIn("足した文書</a>", retro)
        self.assertNotIn("前からの文書", retro)

    def test_retro_folds_long_lists(self) -> None:
        html = d.subsection("x", [f"<li>{n}</li>" for n in range(10)], "なし", visible=8)
        self.assertIn("ほか 2 件を開く", html)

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
        # 調べた日の無い文書も、最終更新日で測ってたたんだ一覧に出る
        self.assertIn("2 件を開く", page)
        self.assertIn("調べた日なし ・ 最終更新 2026-12-01（11 日前）", page)
        self.assertIn("「調べた日」の無い文書 1 件は最終更新日で測った", page)
        self.assertIn("コミット 0123456", page)

    def test_offline_and_error(self) -> None:
        self.assertIn("--offline", d.render([], None, TODAY, NOW, "o/r"))
        page = d.render([], d.GitHubData(error="読めなかった"), TODAY, NOW, "o/r")
        self.assertIn("読めなかった", page)
        self.assertNotIn("開いている PR</h2>", page)


if __name__ == "__main__":
    unittest.main()
