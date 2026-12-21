<#
.SYNOPSIS
  PC 側の API（pc-server-main.js）を動かし、出力を pc-server.log に足していく。

.DESCRIPTION
  install-pc-server.ps1 が、このファイルを pc-server-main.js と同じフォルダーに写し、ログオン時のタスクから動かす。
  記録が 1 MB を超えたら、1 つ前の分（pc-server.log.old）だけ残して新しく始める。
  記録には、待ち受けのアドレスとエラーだけが出る（合言葉・会話の中身は出さない）。
#>
param(
  [string]$Node = 'node'
)

$ErrorActionPreference = 'Stop'

$log = Join-Path $PSScriptRoot 'pc-server.log'
if ((Test-Path -LiteralPath $log) -and (Get-Item -LiteralPath $log).Length -gt 1MB) {
  Move-Item -LiteralPath $log -Destination "$log.old" -Force
}

# node の出力は UTF-8。読み取りの文字コードを合わせないと、記録の日本語が化ける
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
& $Node (Join-Path $PSScriptRoot 'pc-server-main.js') *>> $log
exit $LASTEXITCODE
