#!/usr/bin/env python3
"""作ったページを本物のブラウザー（Chromium）でスマホの幅に開き、画面写真を撮って崩れを調べる。

CI（.github/workflows/repo-dashboard-check.yml）で使う。Playwright（Python 版）が要る。
    python3 -m pip install playwright==1.66.0
    python3 -m playwright install --with-deps chromium

使い方:
    python3 lab/python/repo-dashboard/screenshot.py /tmp/status/index.html --out /tmp/shots

確かめること:
    - 横にはみ出していない（ページの幅が画面の幅を超えない）
    - 推移のグラフと、主な見出しが出ている
    - ブラウザーのコンソールにエラーが出ていない
明るい表示と暗い表示の両方で撮る。
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

# スマホの幅（iPhone の標準的な幅）
WIDTH, HEIGHT = 390, 844
HEADINGS = ("推移", "この 7 日のふりかえり", "見直しどきの文書")


def check(page_path: Path, out: Path) -> list[str]:
    from playwright.sync_api import sync_playwright

    problems: list[str] = []
    out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for scheme in ("light", "dark"):
            context = browser.new_context(
                viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=2, color_scheme=scheme
            )
            page = context.new_page()
            errors: list[str] = []
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(page_path.resolve().as_uri())
            page.screenshot(path=str(out / f"status-{scheme}-top.png"))
            page.screenshot(path=str(out / f"status-{scheme}-full.png"), full_page=True)
            scroll_width = page.evaluate("document.documentElement.scrollWidth")
            if scroll_width > WIDTH:
                problems.append(f"{scheme}: 横にはみ出している（幅 {scroll_width}px > {WIDTH}px）")
            if page.locator(".spark svg").count() == 0:
                problems.append(f"{scheme}: 推移のグラフが無い")
            for heading in HEADINGS:
                if page.get_by_role("heading", name=heading).count() == 0:
                    problems.append(f"{scheme}: 見出し「{heading}」が無い")
            problems += [f"{scheme}: コンソールのエラー: {e}" for e in errors]
            context.close()
        browser.close()
    return problems


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="リポジトリの様子をスマホの幅で撮って調べる")
    parser.add_argument("page", type=Path, help="dashboard.py が作った index.html")
    parser.add_argument("--out", type=Path, required=True, help="画面写真の出力先のフォルダ")
    args = parser.parse_args(argv)
    problems = check(args.page, args.out)
    for problem in problems:
        print(f"screenshot.py: {problem}", file=sys.stderr)
    print(f"screenshot.py: {'問題あり' if problems else '問題なし'} → {args.out}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
