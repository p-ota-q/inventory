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


if __name__ == "__main__":
    unittest.main()
