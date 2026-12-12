"""summarize.py のテスト。

lab/config-scan で `python3 -m unittest test_summarize -v` を動かす。
"""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

import summarize


def sarif(results: list[dict], rules: list[dict] | None = None) -> dict:
    return {
        "version": "2.1.0",
        "runs": [
            {
                "tool": {"driver": {"name": "demo", "version": "1.0", "rules": rules or []}},
                "results": results,
            }
        ],
    }


def result(rule: str, level: str | None, uri: str, line: int, text: str) -> dict:
    r: dict = {
        "ruleId": rule,
        "message": {"text": text},
        "locations": [
            {
                "physicalLocation": {
                    "artifactLocation": {"uri": uri},
                    "region": {"startLine": line},
                }
            }
        ],
    }
    if level:
        r["level"] = level
    return r


class CleanTest(unittest.TestCase):
    def test_markdown_and_html_are_neutralized(self) -> None:
        text = summarize.clean("<img src=x> | `code` [link](https://example.com)")
        self.assertNotIn("<", text)
        self.assertNotIn("`", text)
        self.assertIn("\\|", text)
        self.assertIn("\\[link\\]", text)

    def test_long_text_is_cut(self) -> None:
        self.assertEqual(len(summarize.clean("a" * 500, 50)), 50)

    def test_newlines_become_one_line(self) -> None:
        self.assertEqual(summarize.clean("a\nb\n\nc"), "a b c")


class ReadSarifTest(unittest.TestCase):
    def test_levels_come_from_rules_when_missing(self) -> None:
        data = sarif(
            [result("R1", None, "a.tf", 3, "m"), result("R2", "note", "b.tf", 1, "n")],
            rules=[{"id": "R1", "defaultConfiguration": {"level": "error"}}],
        )
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "demo.sarif"
            path.write_text(json.dumps(data), encoding="utf-8")
            findings, versions = summarize.read_sarif(path)
        self.assertEqual([f.level for f in findings], ["error", "note"])
        self.assertEqual(findings[0].location, "a.tf:3")
        self.assertEqual(versions, {"demo": "1.0"})

    def test_suppressed_results_are_skipped(self) -> None:
        r = result("R1", "error", "a.tf", 1, "m")
        r["suppressions"] = [{"kind": "inSource"}]
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "demo.sarif"
            path.write_text(json.dumps(sarif([r])), encoding="utf-8")
            findings, _ = summarize.read_sarif(path)
        self.assertEqual(findings, [])

    def test_trivy_message_is_shortened(self) -> None:
        msg = "Artifact: x Type: dockerfile Message: Use USER Link: [DS-0002](https://x)"
        self.assertEqual(summarize.short_message(msg), "Use USER")


class RenderTest(unittest.TestCase):
    def test_counts_skipped_and_failed(self) -> None:
        findings = [
            summarize.Finding("demo", "error", "R1", "a.tf:1", "m"),
            summarize.Finding("demo", "warning", "R2", "b.tf:2", "n"),
        ]
        text = summarize.render(
            "lab", findings, {"demo": "1.0"}, ["demo"], ["broken"], ["empty"], 1
        )
        self.assertIn("| demo | 2 | 1 / 1 / 0 |", text)
        self.assertIn("| empty | 対象なし | - |", text)
        self.assertIn("| broken | 動かなかった | - |", text)
        self.assertIn("ほか 1 件", text)

    def test_main_ignores_missing_files(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "summary.md"
            code = summarize.main(["--out", str(out), str(Path(d) / "none.sarif")])
            self.assertEqual(code, 0)
            self.assertIn("| 道具 | 件数 |", out.read_text(encoding="utf-8"))


class AnnotationsTest(unittest.TestCase):
    def test_only_changed_files_heaviest_first(self) -> None:
        findings = [
            summarize.Finding("semgrep", "note", "R3", "lab/a.py:9", "low"),
            summarize.Finding("trivy", "error", "R1", "lab/a.py:2", "high"),
            summarize.Finding("trivy", "error", "R2", "lab/other.py:1", "not changed"),
        ]
        lines = summarize.annotations(findings, {"lab/a.py"})
        self.assertEqual(len(lines), 2)
        self.assertTrue(lines[0].startswith("::warning file=lab/a.py,line=2,title=config-scan trivy"))
        self.assertTrue(lines[0].endswith("::high"))
        self.assertTrue(lines[1].startswith("::notice file=lab/a.py,line=9,"))

    def test_text_cannot_start_another_command(self) -> None:
        findings = [summarize.Finding("x", "warning", "a,b:c", "lab/a.py:1", "m %\n::error::boom")]
        (line,) = summarize.annotations(findings, {"lab/a.py"})
        self.assertEqual(line.count("\n"), 0)
        self.assertIn("a%2Cb%3Ac", line)
        self.assertIn("m %25", line)

    def test_limit_per_kind(self) -> None:
        findings = [summarize.Finding("x", "warning", "R", f"lab/a.py:{i}", "m") for i in range(1, 20)]
        self.assertEqual(len(summarize.annotations(findings, {"lab/a.py"}, limit=10)), 10)


class CountHighTest(unittest.TestCase):
    def test_excluded_tools_are_not_counted(self) -> None:
        findings = [
            summarize.Finding("checkov", "error", "CKV_1", "lab/a.tf:1", "m"),
            summarize.Finding("semgrep", "error", "R1", "lab/a.py:1", "m"),
            summarize.Finding("semgrep", "warning", "R2", "lab/a.py:2", "m"),
        ]
        self.assertEqual(summarize.count_high(findings, ["checkov"]), 1)
        self.assertEqual(summarize.count_high(findings, []), 2)

    def test_main_writes_the_count(self) -> None:
        data = sarif([result("R1", "error", "a.tf", 1, "m"), result("R2", "note", "b.tf", 1, "n")])
        with tempfile.TemporaryDirectory() as d:
            sarif_path = Path(d) / "trivy.sarif"
            sarif_path.write_text(json.dumps(data), encoding="utf-8")
            count = Path(d) / "high-count.txt"
            out = Path(d) / "summary.md"
            summarize.main(["--out", str(out), "--high-count", str(count), str(sarif_path)])
            self.assertEqual(count.read_text(encoding="utf-8").strip(), "1")
            summarize.main(
                ["--out", str(out), "--high-count", str(count), "--high-exclude", "trivy", str(sarif_path)]
            )
            self.assertEqual(count.read_text(encoding="utf-8").strip(), "0")


if __name__ == "__main__":
    unittest.main()
