"""select_tools.py のテスト。

lab/config-scan で `python3 -m unittest test_select_tools -v` を動かす。
"""

from __future__ import annotations

import unittest

import select_tools


class SelectTest(unittest.TestCase):
    def test_code_change_runs_gitleaks_and_semgrep(self) -> None:
        self.assertEqual(select_tools.select(["lab/python/app.py"]), (["gitleaks", "semgrep"], False))

    def test_lockfile_runs_osv_scanner(self) -> None:
        tools, _ = select_tools.select(["lab/typescript/x/package-lock.json"])
        self.assertIn("osv-scanner", tools)
        self.assertNotIn("checkov", tools)

    def test_iac_runs_checkov_and_trivy(self) -> None:
        tools, _ = select_tools.select(["lab/infra/main.bicep", "lab/app/Dockerfile"])
        self.assertEqual(tools, ["gitleaks", "checkov", "trivy", "semgrep"])

    def test_workflow_change_runs_zizmor_only(self) -> None:
        self.assertEqual(select_tools.select([".github/workflows/pages.yml"]), (["zizmor"], False))

    def test_scanner_change_runs_everything_with_samples(self) -> None:
        tools, samples = select_tools.select(["lab/config-scan/scan.sh"])
        self.assertEqual(tools, select_tools.ALL_TOOLS)
        self.assertTrue(samples)

    def test_files_outside_target_run_nothing(self) -> None:
        self.assertEqual(select_tools.select(["notes/README.md", "", "apps/x/main.py"]), ([], False))

    def test_ignore_files(self) -> None:
        self.assertEqual(select_tools.select([".gitleaksignore"])[0], ["gitleaks"])
        self.assertEqual(select_tools.select(["./.trivyignore"])[0], ["trivy"])


if __name__ == "__main__":
    unittest.main()
