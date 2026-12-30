#!/usr/bin/env python3
"""変わったファイルの一覧から、config-scan で動かす道具を選ぶ。

標準ライブラリだけで動く。CI（.github/workflows/config-scan.yml）が PR と main への push のときに使う。
週 1 回と手で動かすときは、これを使わずに全部の道具を動かす。

  python3 lab/config-scan/select_tools.py changed.txt
  # → tools=gitleaks semgrep
  #   samples=false

changed.txt は 1 行に 1 つ、リポジトリからの相対パス（git diff --name-only の出力）。
結果は GITHUB_OUTPUT にそのまま足せる「名前=値」の形で、標準出力に書く。
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path, PurePosixPath

ALL_TOOLS = ["osv-scanner", "gitleaks", "checkov", "trivy", "zizmor", "semgrep"]

# 検査する場所（scan.sh の既定と同じ）と、道具そのものの場所
TARGET = "lab"
TOOL_DIR = "lab/config-scan"
WORKFLOW_FILE = ".github/workflows/config-scan.yml"

# 依存のファイル（OSV-Scanner が読むもの）
DEP_FILES = {
    "package.json", "package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock",
    "bun.lock", "pyproject.toml", "poetry.lock", "uv.lock", "pipfile", "pipfile.lock",
    "pdm.lock", "go.mod", "go.sum", "cargo.toml", "cargo.lock", "gemfile", "gemfile.lock",
    "composer.json", "composer.lock", "pom.xml", "gradle.lockfile", "libs.versions.toml",
    "build.gradle", "build.gradle.kts", "packages.lock.json", "pubspec.lock", "mix.lock",
}

# IaC・コンテナの定義（Checkov と Trivy が読むもの）
IAC_SUFFIXES = {".tf", ".tfvars", ".hcl", ".bicep", ".yaml", ".yml", ".template"}

# コード（Semgrep が読むもの）
CODE_SUFFIXES = {
    ".py", ".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".vue", ".go", ".java", ".kt", ".kts",
    ".scala", ".rb", ".php", ".cs", ".rs", ".swift", ".c", ".h", ".cc", ".cpp", ".sh", ".bash",
    ".html", ".tf", ".bicep", ".json", ".yaml", ".yml",
}


def is_dockerfile(name: str) -> bool:
    lower = name.lower()
    return (
        lower in ("dockerfile", "containerfile")
        or lower.startswith("dockerfile.")
        or lower.endswith(".dockerfile")
    )


def is_dep_file(name: str) -> bool:
    lower = name.lower()
    return lower in DEP_FILES or (lower.startswith("requirements") and lower.endswith(".txt"))


def tools_for(path: str) -> set[str]:
    """1 つのファイルの変化で動かす道具。"""
    p = PurePosixPath(path)
    name = p.name
    suffix = p.suffix.lower()

    if path == WORKFLOW_FILE or path.startswith(TOOL_DIR + "/"):
        # 道具そのものを変えたときは、全部を動かして確かめる
        return set(ALL_TOOLS)
    if path.startswith(".github/workflows/") or path.startswith(".github/actions/"):
        return {"zizmor"}
    if path == ".gitleaksignore":
        return {"gitleaks"}
    if path == ".trivyignore":
        return {"trivy"}
    if not path.startswith(TARGET + "/"):
        return set()

    tools = {"gitleaks"}  # 鍵はどのファイルにも入りうる
    if is_dep_file(name):
        tools.add("osv-scanner")
    if is_dockerfile(name) or suffix in IAC_SUFFIXES or (suffix == ".json" and not is_dep_file(name)):
        tools.update({"checkov", "trivy"})
    if is_dockerfile(name) or suffix in CODE_SUFFIXES:
        tools.add("semgrep")
    return tools


def select(paths: list[str]) -> tuple[list[str], bool]:
    """動かす道具（ALL_TOOLS の順）と、見本も検査するか。"""
    chosen: set[str] = set()
    samples = False
    for raw in paths:
        path = raw.strip().removeprefix("./")
        if not path:
            continue
        chosen |= tools_for(path)
        if path == WORKFLOW_FILE or path.startswith(TOOL_DIR + "/"):
            samples = True
    return [t for t in ALL_TOOLS if t in chosen], samples


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("changed", type=Path, help="変わったファイルの一覧（1 行に 1 つ）")
    args = parser.parse_args(argv)

    paths = args.changed.read_text(encoding="utf-8").splitlines()
    tools, samples = select(paths)
    sys.stdout.write(f"tools={' '.join(tools)}\n")
    sys.stdout.write(f"samples={'true' if samples else 'false'}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
