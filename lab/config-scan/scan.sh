#!/usr/bin/env bash
# アプリの構成（IaC・コンテナ・CI の設定・依存・シークレット・コード）をまとめて検査し、
# 1 つの Markdown のまとめ（summary.md）にする。
#
# 使い方:
#   lab/config-scan/scan.sh                      # lab/ を検査（見本の samples/ は除く）
#   lab/config-scan/scan.sh lab/config-scan/samples \
#     --workflows lab/config-scan/samples/github-actions   # わざと危ない見本を検査
#
# 主なオプション:
#   --out DIR         結果を置く場所（既定: リポジトリの直下の config-scan-out/）
#   --workflows DIR   zizmor で見る GitHub Actions のファイルの場所（既定: .github/workflows）
#   --tools "a b"     動かす道具（既定: osv-scanner gitleaks checkov trivy zizmor semgrep）
#   --runner MODE     docker（既定・道具はコンテナで動かす）か local（PATH にある道具を使う）
#   --annotate FILE   FILE に書いたパスにある指摘を、GitHub Actions の注釈として書く（CI 用）
#   --fail-on-high    「高」（SARIF の error）が 1 件でもあれば、終了コードを 3 にする。
#                     Checkov は重さを付けず全部「高」になるので数えない（CONFIG_SCAN_HIGH_EXCLUDE で変えられる）
#
# 見つかったものがあっても、既定では終了コードは 0（報告だけ）。
# 道具が動かなかった（SARIF ができなかった）ときは、終了コードを 1 にする。
# クラウドの資格情報は使わない。動いているクラウドを見る道具（Prowler など）は動かさない。

set -euo pipefail

# ---- 道具の版（版を上げるときは、タグとダイジェストを一緒に変える。README の「版の上げ方」） ----
OSV_IMAGE='ghcr.io/google/osv-scanner:v2.7.1@sha256:a70ffffc2bfd33482953e5d6b64c6fcdb30239717a07b0f0d3ab2859ce3e4cde'
GITLEAKS_IMAGE='docker.io/zricethezav/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f'
CHECKOV_IMAGE='docker.io/bridgecrew/checkov:3.4.14@sha256:3f1d4443b31f76a125764803a786f1370a0fe84627d531e8890b7b5d35f73511'
TRIVY_IMAGE='docker.io/aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36'
ZIZMOR_IMAGE='ghcr.io/zizmorcore/zizmor:1.33.1@sha256:ecd3ffe6158de1322e05a044ed43749bee12b1dccb7e1a7859bc6ac4b2a1c516'
SEMGREP_IMAGE='docker.io/semgrep/semgrep:1.189.0@sha256:2408c330d17e5454690bb878ecbe48161ca20dca131c763128f0dc4b01e27d40'

# lab/ を検査するときに除く場所（わざと危なく書いた見本）
SAMPLES_DIR='lab/config-scan/samples'

usage() {
  sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'
}

TARGET=''
OUT=''
WORKFLOWS='.github/workflows'
TOOLS='osv-scanner gitleaks checkov trivy zizmor semgrep'
RUNNER="${CONFIG_SCAN_RUNNER:-docker}"
ANNOTATE=''
FAIL_ON_HIGH=''
HIGH_EXCLUDE="${CONFIG_SCAN_HIGH_EXCLUDE-checkov}"

while [ $# -gt 0 ]; do
  case "$1" in
    --out|--workflows|--tools|--runner|--annotate)
      if [ $# -lt 2 ]; then echo "$1 には値が要る" >&2; exit 2; fi ;;
  esac
  case "$1" in
    --out) OUT="$2"; shift 2 ;;
    --workflows) WORKFLOWS="$2"; shift 2 ;;
    --tools) TOOLS="$2"; shift 2 ;;
    --runner) RUNNER="$2"; shift 2 ;;
    --annotate) ANNOTATE="$2"; shift 2 ;;
    --fail-on-high) FAIL_ON_HIGH=1; shift ;;
    -h|--help) usage; exit 0 ;;
    -*) echo "知らないオプション: $1" >&2; usage >&2; exit 2 ;;
    *) TARGET="$1"; shift ;;
  esac
done

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

TARGET="${TARGET:-lab}"
TARGET="${TARGET%/}"
OUT="${OUT:-$ROOT/config-scan-out}"

# 検査の対象は、リポジトリの中の相対パスに限る（コンテナには、リポジトリだけを読み取り専用で渡す）
case "$TARGET" in
  /*|..|../*|*/../*|*/..)
    echo "対象はリポジトリの中の相対パスで書いてください: $TARGET" >&2; exit 2 ;;
esac
if [ ! -d "$TARGET" ]; then
  echo "対象のフォルダがありません: $TARGET" >&2; exit 2
fi
case "$RUNNER" in
  docker|local) ;;
  *) echo "--runner は docker か local: $RUNNER" >&2; exit 2 ;;
esac

mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
rm -f "$OUT"/*.sarif "$OUT"/*.log "$OUT"/summary.md "$OUT"/high-count.txt

# 見本を除くのは、見本を含む外側（lab/ など）を検査するときだけ
EXCLUDE=''
if [ "$TARGET" = . ]; then
  EXCLUDE="$SAMPLES_DIR"
else
  case "$SAMPLES_DIR" in
    "$TARGET"/*) EXCLUDE="$SAMPLES_DIR" ;;
  esac
fi

# 道具を 1 つ動かす。
#   $1: 結果の名前、$2: イメージ、$3: ネットワーク（none か bridge）、$4: 道具のコマンド、残り: 引数
# 引数の中の @OUT@ は、結果の置き場所（コンテナでは /out）に置き換える。
# docker のときは、イメージごとの ENTRYPOINT の違いをならすため、--entrypoint で道具を指す。
# コンテナには、リポジトリを読み取り専用で、結果の置き場所だけを書き込める形で渡す。
run_tool() {
  local name="$1" image="$2" network="$3" bin="$4"
  shift 4
  local outdir args=() a
  if [ "$RUNNER" = docker ]; then outdir=/out; else outdir="$OUT"; fi
  for a in "$@"; do args+=("${a//@OUT@/$outdir}"); done

  echo "==> $name"
  if [ "$RUNNER" = docker ]; then
    docker run --rm \
      --network "$network" \
      --user "$(id -u):$(id -g)" \
      --env HOME=/tmp \
      --read-only --tmpfs /tmp:exec \
      -v "$ROOT:/src:ro" \
      -v "$OUT:/out" \
      -w /src \
      --entrypoint "$bin" \
      "$image" "${args[@]}" >"$OUT/$name.log" 2>&1 || true
  else
    "$bin" "${args[@]}" >"$OUT/$name.log" 2>&1 || true
  fi
}

# 道具ごとのコマンド。見つかっても終了コードが 0 になる指定を付け、結果は SARIF で書かせる。
scan_osv() {
  # このイメージだけ、道具が PATH の外（/osv-scanner）にある
  local bin=osv-scanner
  if [ "$RUNNER" = docker ]; then bin=/osv-scanner; fi
  run_tool osv-scanner "$OSV_IMAGE" bridge \
    "$bin" scan source --recursive \
    --format sarif --output-file @OUT@/osv-scanner.sarif "$TARGET"
  # 依存のファイル（ロックファイルなど）が 1 つも無いときは、失敗ではなく「対象なし」とする
  if [ ! -s "$OUT/osv-scanner.sarif" ] && grep -q 'No package sources found' "$OUT/osv-scanner.log"; then
    echo "    依存のファイルが無いので、対象なし"
    skipped+=(osv-scanner)
  fi
  # 脆弱性のデータベース（api.osv.dev）に問い合わせられなかったときも、0 件の SARIF ができる。
  # 「0 件」と読み違えないように、動かなかったことにする
  if grep -q 'Error during' "$OUT/osv-scanner.log"; then
    rm -f "$OUT/osv-scanner.sarif"
  fi
}

scan_gitleaks() {
  # --redact: 見つけた値そのものは、結果に書かない
  run_tool gitleaks "$GITLEAKS_IMAGE" none \
    gitleaks dir --no-banner --redact --exit-code 0 \
    --report-format sarif --report-path @OUT@/gitleaks.sarif "$TARGET"
}

scan_checkov() {
  local skip=()
  if [ -n "$EXCLUDE" ]; then skip=(--skip-path "$EXCLUDE"); fi
  run_tool checkov "$CHECKOV_IMAGE" none \
    checkov --directory "$TARGET" ${skip[@]+"${skip[@]}"} \
    --framework terraform bicep arm dockerfile kubernetes helm cloudformation \
    --skip-download --soft-fail --quiet --compact \
    --output sarif --output-file-path @OUT@
  # checkov は results_sarif.sarif という名前で書く
  if [ -f "$OUT/results_sarif.sarif" ]; then mv "$OUT/results_sarif.sarif" "$OUT/checkov.sarif"; fi
}

scan_trivy() {
  local skip=()
  if [ -n "$EXCLUDE" ]; then skip=(--skip-dirs "$EXCLUDE"); fi
  run_tool trivy "$TRIVY_IMAGE" bridge \
    trivy fs --scanners misconfig ${skip[@]+"${skip[@]}"} \
    --cache-dir /tmp/trivy-cache --exit-code 0 \
    --disable-telemetry --skip-version-check \
    --format sarif --output @OUT@/trivy.sarif "$TARGET"
}

scan_zizmor() {
  if [ ! -d "$WORKFLOWS" ]; then
    echo "==> zizmor: $WORKFLOWS が無いので飛ばす"
    skipped+=(zizmor)
    return
  fi
  # zizmor はフォルダを渡すと、その下の .github/workflows を探す。
  # .github の外（見本など）でも見られるように、YAML のファイルを 1 つずつ渡す
  local files=() f
  while IFS= read -r f; do files+=("$f"); done < <(
    find "$WORKFLOWS" -maxdepth 1 -type f \( -name '*.yml' -o -name '*.yaml' \) | sort
  )
  if [ ${#files[@]} -eq 0 ]; then
    echo "==> zizmor: $WORKFLOWS に YAML が無いので飛ばす"
    skipped+=(zizmor)
    return
  fi
  # --offline: GitHub に問い合わせる監査はしない（トークンが要らない）
  # zizmor は SARIF を標準出力に書くので、ログから分けて受け取る
  local log="$OUT/zizmor.log" sarif="$OUT/zizmor.sarif"
  echo "==> zizmor"
  if [ "$RUNNER" = docker ]; then
    docker run --rm --network none --user "$(id -u):$(id -g)" --env HOME=/tmp \
      --read-only --tmpfs /tmp:exec -v "$ROOT:/src:ro" -w /src \
      --entrypoint zizmor "$ZIZMOR_IMAGE" \
      --offline --no-exit-codes --format sarif "${files[@]}" >"$sarif" 2>"$log" || true
  else
    zizmor --offline --no-exit-codes --format sarif "${files[@]}" >"$sarif" 2>"$log" || true
  fi
  if [ ! -s "$sarif" ]; then rm -f "$sarif"; fi
}

scan_semgrep() {
  local skip=()
  if [ -n "$EXCLUDE" ]; then skip=(--exclude "$EXCLUDE"); fi
  # p/default: Semgrep の公開のルール（Semgrep Rules License。自分で使う分には使える）
  run_tool semgrep "$SEMGREP_IMAGE" bridge \
    semgrep scan --config p/default --metrics off --disable-version-check \
    ${skip[@]+"${skip[@]}"} --sarif --output @OUT@/semgrep.sarif "$TARGET"
}

in_list() {
  local x="$1" y
  shift
  for y in "$@"; do [ "$x" = "$y" ] && return 0; done
  return 1
}

failed=()
skipped=()
for tool in $TOOLS; do
  case "$tool" in
    osv-scanner) scan_osv ;;
    gitleaks) scan_gitleaks ;;
    checkov) scan_checkov ;;
    trivy) scan_trivy ;;
    zizmor) scan_zizmor ;;
    semgrep) scan_semgrep ;;
    *) echo "知らない道具: $tool" >&2; exit 2 ;;
  esac
  if [ ! -s "$OUT/$tool.sarif" ] && ! in_list "$tool" ${skipped[@]+"${skipped[@]}"}; then
    echo "    $tool の結果（SARIF）ができなかった。$OUT/$tool.log を見てください" >&2
    failed+=("$tool")
  fi
done

sum_args=(--target "$TARGET" --out "$OUT/summary.md")
if [ ${#failed[@]} -gt 0 ]; then sum_args+=(--failed "${failed[*]}"); fi
if [ ${#skipped[@]} -gt 0 ]; then sum_args+=(--skipped "${skipped[*]}"); fi
if [ -n "$ANNOTATE" ]; then sum_args+=(--annotate "$ANNOTATE"); fi
sum_args+=(--high-count "$OUT/high-count.txt" --high-exclude "$HIGH_EXCLUDE")
python3 "$ROOT/lab/config-scan/summarize.py" "${sum_args[@]}" "$OUT"/*.sarif

echo
echo "まとめ: $OUT/summary.md"

if [ ${#failed[@]} -gt 0 ]; then
  echo "動かなかった道具: ${failed[*]}" >&2
  exit 1
fi

high="$(cat "$OUT/high-count.txt" 2>/dev/null || echo 0)"
if [ -n "$FAIL_ON_HIGH" ] && [ "$high" -gt 0 ]; then
  echo "「高」が ${high} 件ある（数えない道具: ${HIGH_EXCLUDE:-なし}）" >&2
  exit 3
fi
