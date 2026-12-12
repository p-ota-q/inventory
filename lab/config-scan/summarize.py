#!/usr/bin/env python3
"""いくつかの道具が書いた SARIF を読み、1 つの Markdown のまとめにする。

標準ライブラリだけで動く。
道具ごとの件数（重さ別）と、重いものから順に上位の指摘を並べる。
指摘の文はファイルの中身から来ることがあるので、Markdown や HTML として効かないように無害にする。

--annotate を付けると、そのファイルに書いたパス（PR で変わったファイル）にある指摘を、
GitHub Actions の注釈（::warning など）として標準出力に書く。PR の差分の行に出る。
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

# SARIF の level を、重い順に並べるための順位
LEVEL_ORDER = {"error": 0, "warning": 1, "note": 2, "none": 3}
LEVEL_LABEL = {"error": "高", "warning": "中", "note": "低", "none": "情報"}

# 道具ごとに、まとめに載せる指摘の数の上限
DEFAULT_LIMIT = 15
MESSAGE_MAX = 120

# 注釈の数の上限。GitHub は 1 つのステップで warning と notice をそれぞれ 10 件までしか出さない
ANNOTATE_LIMIT = 10
ANNOTATION_COMMAND = {"error": "warning", "warning": "warning", "note": "notice", "none": "notice"}


@dataclass(frozen=True)
class Finding:
    tool: str
    level: str
    rule: str
    location: str
    message: str


def clean(text: str, limit: int = MESSAGE_MAX) -> str:
    """1 行にまとめ、Markdown・HTML として効く文字を無害にして、長ければ切る。"""
    one_line = " ".join(str(text).split())
    if len(one_line) > limit:
        one_line = one_line[: limit - 1] + "…"
    for ch, rep in (
        ("&", "&amp;"),
        ("<", "&lt;"),
        (">", "&gt;"),
        ("|", "\\|"),
        ("`", "'"),
        ("[", "\\["),
        ("]", "\\]"),
    ):
        one_line = one_line.replace(ch, rep)
    return one_line


def escape_data(text: str) -> str:
    """注釈の本文を、ワークフローのコマンドとして効かない形にする（改行で次のコマンドを始めさせない）。"""
    return text.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")


def escape_property(text: str) -> str:
    """注釈の file・title などの値を、ワークフローのコマンドとして効かない形にする。"""
    return escape_data(text).replace(":", "%3A").replace(",", "%2C")


def split_location(location: str) -> tuple[str, int | None]:
    path, _, line = location.rpartition(":")
    if path and line.isdigit():
        return path, int(line)
    return location, None


def annotations(findings: list[Finding], changed: set[str], limit: int = ANNOTATE_LIMIT) -> list[str]:
    """変わったファイルにある指摘を、重い順に、GitHub Actions の注釈の行にする。"""
    picked: dict[str, list[str]] = {"warning": [], "notice": []}
    hits = [f for f in findings if split_location(f.location)[0] in changed]
    hits.sort(key=lambda f: (LEVEL_ORDER[f.level], f.location, f.tool, f.rule))
    for f in hits:
        command = ANNOTATION_COMMAND[f.level]
        if len(picked[command]) >= limit:
            continue
        path, line = split_location(f.location)
        props = [f"file={escape_property(path)}"]
        if line:
            props.append(f"line={line}")
        title = f"config-scan {f.tool}（{LEVEL_LABEL[f.level]}）: {f.rule}"
        props.append(f"title={escape_property(' '.join(title.split())[:100])}")
        message = " ".join(str(f.message).split())[:MESSAGE_MAX * 2]
        picked[command].append(f"::{command} {','.join(props)}::{escape_data(message)}")
    return picked["warning"] + picked["notice"]


def count_high(findings: list[Finding], exclude: list[str]) -> int:
    """「高」（error）の件数。exclude の道具は数えない。"""
    return sum(1 for f in findings if f.level == "error" and f.tool not in exclude)


def rule_levels(run: dict) -> dict[str, str]:
    """ルールの既定の level（結果に level が無いときに使う）。"""
    levels: dict[str, str] = {}
    driver = run.get("tool", {}).get("driver", {})
    for rule in driver.get("rules", []) or []:
        rid = rule.get("id")
        level = (rule.get("defaultConfiguration") or {}).get("level")
        if rid and level:
            levels[rid] = level
    return levels


def location_of(result: dict) -> str:
    locs = result.get("locations") or []
    if not locs:
        return "-"
    phys = locs[0].get("physicalLocation") or {}
    uri = (phys.get("artifactLocation") or {}).get("uri", "-")
    uri = uri.removeprefix("file://").removeprefix("/src/")
    line = (phys.get("region") or {}).get("startLine")
    return f"{uri}:{line}" if line else uri


def fix_location(location: str, target: str) -> str:
    """道具によっては、検査した場所からの相対パスで書く。リポジトリからの相対パスにそろえる。"""
    path = location.rsplit(":", 1)[0] if location.rsplit(":", 1)[-1].isdigit() else location
    if location == "-" or target in ("", "-", ".") or Path(path).exists():
        return location
    if (Path(target) / path).exists():
        return f"{target.rstrip('/')}/{location}"
    return location


def short_message(message: str) -> str:
    """Trivy の「Artifact: … Message: 本文」の形から、本文だけを取り出す。"""
    marker = "Message: "
    if message.startswith("Artifact:") and marker in message:
        message = message.split(marker, 1)[1]
        message = message.split(" Link: ", 1)[0]
    return message


def read_sarif(path: Path, target: str = "-") -> tuple[list[Finding], dict[str, str]]:
    """SARIF を読み、指摘の一覧と、道具の名前と版を返す。"""
    data = json.loads(path.read_text(encoding="utf-8"))
    findings: list[Finding] = []
    versions: dict[str, str] = {}
    for run in data.get("runs", []) or []:
        driver = run.get("tool", {}).get("driver", {})
        tool = path.stem
        versions[tool] = str(driver.get("version") or driver.get("semanticVersion") or "")
        levels = rule_levels(run)
        for result in run.get("results", []) or []:
            if result.get("suppressions"):
                continue
            rule = result.get("ruleId") or "-"
            level = result.get("level") or levels.get(rule) or "warning"
            if level not in LEVEL_ORDER:
                level = "warning"
            message = short_message((result.get("message") or {}).get("text", ""))
            location = fix_location(location_of(result), target)
            findings.append(Finding(tool, level, rule, location, message))
    return findings, versions


def render(
    target: str,
    findings: list[Finding],
    versions: dict[str, str],
    tools: list[str],
    failed: list[str],
    skipped: list[str],
    limit: int,
) -> str:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    out: list[str] = []
    out.append("# 構成のセキュリティ検査のまとめ")
    out.append("")
    out.append(f"対象: `{clean(target)}`（{now}）")
    out.append("")
    out.append("CI の lab/ の検査は、「高」が 1 件でもあると落とす（Checkov は数えない）。")
    out.append("重さは SARIF の level（error=高・warning=中・note=低）。")
    out.append("")

    by_tool: dict[str, list[Finding]] = {t: [] for t in tools}
    for f in findings:
        by_tool.setdefault(f.tool, []).append(f)

    out.append("| 道具 | 件数 | 高 / 中 / 低 |")
    out.append("|---|---|---|")
    for tool, items in by_tool.items():
        c = Counter(f.level for f in items)
        out.append(
            f"| {clean(tool)} | {len(items)} | {c['error']} / {c['warning']} / {c['note'] + c['none']} |"
        )
    for tool in skipped:
        out.append(f"| {clean(tool)} | 対象なし | - |")
    for tool in failed:
        out.append(f"| {clean(tool)} | 動かなかった | - |")
    out.append("")

    if failed:
        out.append("動かなかった道具は、結果の置き場所の `道具の名前.log` を見る。")
        out.append("")
    if "checkov" in by_tool and by_tool["checkov"]:
        out.append("Checkov は、有料の基盤につながないと重さを付けない。")
        out.append("そのため、見つけたものは全部「高」と数えられる。")
        out.append("")

    for tool, items in by_tool.items():
        if not items:
            continue
        ver = versions.get(tool)
        out.append(f"## {clean(tool)}" + (f"（{clean(ver, 40)}）" if ver else ""))
        out.append("")
        items = sorted(items, key=lambda f: (LEVEL_ORDER[f.level], f.location, f.rule))
        for f in items[:limit]:
            out.append(
                f"- **{LEVEL_LABEL[f.level]}** `{clean(f.rule, 60)}` {clean(f.location, 80)}"
            )
            out.append(f"  {clean(f.message)}")
        if len(items) > limit:
            out.append(f"- ほか {len(items) - limit} 件（SARIF を見る）")
        out.append("")
    return "\n".join(out).rstrip() + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sarif", nargs="*", type=Path, help="道具が書いた SARIF")
    parser.add_argument("--target", default="-", help="検査した場所（まとめに書くだけ）")
    parser.add_argument("--out", type=Path, required=True, help="まとめの Markdown")
    parser.add_argument("--failed", default="", help="動かなかった道具（空白で区切る）")
    parser.add_argument("--skipped", default="", help="対象が無くて飛ばした道具（空白で区切る）")
    parser.add_argument("--limit", type=int, default=DEFAULT_LIMIT)
    parser.add_argument(
        "--annotate",
        type=Path,
        help="このファイルに書いたパス（1 行に 1 つ）にある指摘を、GitHub Actions の注釈として書く",
    )
    parser.add_argument(
        "--high-count",
        type=Path,
        help="「高」（SARIF の error）の件数を、このファイルに書く（--high-exclude の道具は数えない）",
    )
    parser.add_argument(
        "--high-exclude",
        default="",
        help="「高」を数えない道具（空白で区切る。例: checkov）",
    )
    args = parser.parse_args(argv)

    findings: list[Finding] = []
    versions: dict[str, str] = {}
    tools: list[str] = []
    failed = args.failed.split()
    for path in args.sarif:
        if not path.is_file():
            continue
        try:
            items, vers = read_sarif(path, args.target)
        except (json.JSONDecodeError, UnicodeDecodeError, AttributeError) as e:
            print(f"{path} を読めなかった: {e}", file=sys.stderr)
            failed.append(path.stem)
            continue
        tools.append(path.stem)
        findings.extend(items)
        versions.update(vers)

    args.out.write_text(
        render(args.target, findings, versions, tools, failed, args.skipped.split(), args.limit),
        encoding="utf-8",
    )
    if args.high_count:
        args.high_count.write_text(
            f"{count_high(findings, args.high_exclude.split())}\n", encoding="utf-8"
        )
    if args.annotate and args.annotate.is_file():
        changed = {
            line.strip().removeprefix("./")
            for line in args.annotate.read_text(encoding="utf-8").splitlines()
            if line.strip()
        }
        for line in annotations(findings, changed):
            print(line)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
