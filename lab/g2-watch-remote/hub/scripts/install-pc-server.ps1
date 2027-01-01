<#
.SYNOPSIS
  PC 側の API（単独のサーバー）を自分のフォルダーに置き、ログオン時に起動するタスクとして登録する。

.DESCRIPTION
  1. hub で npm run build:pc を動かし、dist-server/pc-server-main.js を作る
  2. -Dest（決まりは %LOCALAPPDATA%\G2WatchRemote\pc-server）に写し、使うライブラリ（jsdom など）を入れる。
     リポジトリのブランチが変わっても、動いているサーバーが変わらないように、写したものを動かす
  3. サインインの 30 秒後に start-pc-server.ps1 を最小化で動かすタスクを登録する。
     管理者権限は要らない（自分のユーザーで、サインイン中だけ動くタスク）

  待ち受けは 127.0.0.1 と Tailscale のアドレスの 8790 番だけ（家の LAN には出さない）。
  合言葉は ~/.g2remote/pc-token（開発サーバーと同じもの）。
  -Unregister でタスクを消す（置いたファイルは残す）。

.EXAMPLE
  pwsh -File .\scripts\install-pc-server.ps1
  pwsh -File .\scripts\install-pc-server.ps1 -NoTask -Dest C:\path\to\try
  pwsh -File .\scripts\install-pc-server.ps1 -Unregister
#>
param(
  [string]$Dest = (Join-Path $env:LOCALAPPDATA 'G2WatchRemote\pc-server'),
  [string]$TaskName = 'G2 Watch Remote PC API',
  [switch]$NoTask,
  [switch]$Unregister
)

$ErrorActionPreference = 'Stop'

if ($Unregister) {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
  Write-Host "削除しました: $TaskName"
  return
}

$hub = Split-Path -Parent $PSScriptRoot

Push-Location $hub
try {
  npm run build:pc
  if ($LASTEXITCODE -ne 0) { throw 'npm run build:pc に失敗した' }
} finally {
  Pop-Location
}

New-Item -ItemType Directory -Force -Path $Dest | Out-Null
Copy-Item -LiteralPath (Join-Path $hub 'dist-server\pc-server-main.js') -Destination $Dest -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'start-pc-server.ps1') -Destination $Dest -Force

# 使うライブラリは、hub に入っているのと同じ版にそろえる
$dependencies = [ordered]@{}
foreach ($name in 'jsdom', '@mozilla/readability', 'fast-xml-parser') {
  $manifest = Get-Content -LiteralPath (Join-Path $hub "node_modules\$name\package.json") -Raw | ConvertFrom-Json
  $dependencies[$name] = $manifest.version
}
[ordered]@{ name = 'g2-watch-remote-pc-server'; private = $true; type = 'module'; dependencies = $dependencies } |
  ConvertTo-Json | Set-Content -LiteralPath (Join-Path $Dest 'package.json') -Encoding utf8

Push-Location $Dest
try {
  npm install --omit=dev --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { throw 'npm install に失敗した' }
} finally {
  Pop-Location
}
Write-Host "置きました: $Dest"

# Even Terminal と読み方が合っているかを確かめる（合わなくても、入れるのはやめない。
# Even Terminal を上げたあとも、同じコマンドで確かめられる）
$checkCommand = "node `"$(Join-Path $Dest 'pc-server-main.js')`" --check-even-terminal"
Write-Host ''
Write-Host 'Even Terminal を確かめる:'
& node (Join-Path $Dest 'pc-server-main.js') --check-even-terminal
Write-Host ''

if ($NoTask) { return }

$pwsh = (Get-Command pwsh).Source
$node = (Get-Command node).Source
$start = Join-Path $Dest 'start-pc-server.ps1'
$user = "$env:USERDOMAIN\$env:USERNAME"

# Windows Terminal ではなく conhost で開く。Windows Terminal だと -WindowStyle Minimized が効かないため
$arguments = @(
  "`"$pwsh`"", '-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Minimized',
  '-File', "`"$start`"", '-Node', "`"$node`""
) -join ' '

$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\conhost.exe" -Argument $arguments -WorkingDirectory $Dest
# Tailscale の準備を待つため、サインインの 30 秒後に起動する（まだなら、サーバーが 30 秒ごとに試し直す）
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$trigger.Delay = 'PT30S'
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
# 既定の「3 日で停止」を外し、バッテリー駆動でも止めない。二重起動はしない。落ちたら 1 分後に起動し直す
$settings = New-ScheduledTaskSettingsSet `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -MultipleInstances IgnoreNew `
  -RestartCount 3 `
  -RestartInterval (New-TimeSpan -Minutes 1)

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings `
  -Description 'G2 Watch リモコンの PC 側の API（127.0.0.1 と Tailscale の 8790 番）を、ログオン時に起動する' `
  -Force | Out-Null

Write-Host "登録しました: $TaskName"
Write-Host "今すぐ起動するには: Start-ScheduledTask -TaskName '$TaskName'"
Write-Host 'スマホのブリッジに覚えさせるリンクを出すには: npm run pc:link'
Write-Host "Even Terminal を上げたあとに確かめるには: $checkCommand"
