<#
.SYNOPSIS
  再起動の前に動いていた Claude のセッションを、サインインしたときに開き直すタスクを、タスク スケジューラに登録する。

.DESCRIPTION
  keep-claude-sessions.ps1 を、サインインしたときと、5 分ごと（サインインしている間だけ）に、ウィンドウを出さずに起動する。

  keep-claude-sessions.ps1 と resume-claude-session.ps1 を %LOCALAPPDATA%\ClaudeRemoteControl\scripts にコピーし、
  タスクはコピーのほうを動かす。リポジトリのフォルダは複数のセッションで共有していて、ブランチが切り替わることがあり、
  そのブランチにスクリプトがないとタスクが失敗するため。スクリプトを直したら、もう一度このスクリプトを実行してコピーし直す。

  管理者権限は不要（自分のユーザーで、サインイン中だけ動くタスクとして登録する）。
  同じ名前のタスクがあれば上書きする。登録したあと一度動かし、いま動いているセッションを記録する。
  -Unregister で削除する（コピーと記録は残る）。

.PARAMETER IntervalMinutes
  動いているセッションを記録する間隔（分）。

.EXAMPLE
  pwsh -File .\register-keep-claude-sessions.ps1
  pwsh -File .\register-keep-claude-sessions.ps1 -Unregister
#>
param(
  [string]$TaskName = 'Keep Claude sessions',
  [int]$IntervalMinutes = 5,
  [switch]$Unregister
)

$ErrorActionPreference = 'Stop'

if ($Unregister) {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
  Write-Host "削除しました: $TaskName"
  return
}

$installDir = Join-Path $env:LOCALAPPDATA 'ClaudeRemoteControl\scripts'
New-Item -ItemType Directory -Force -Path $installDir | Out-Null
foreach ($name in 'keep-claude-sessions.ps1', 'resume-claude-session.ps1') {
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination $installDir -Force
}
$keepScript = Join-Path $installDir 'keep-claude-sessions.ps1'

$pwsh = (Get-Command pwsh).Source
$user = "$env:USERDOMAIN\$env:USERNAME"

# conhost の --headless でウィンドウを出さない（5 分ごとに画面がちらつかないように）
$arguments = @(
  '--headless', "`"$pwsh`"", '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
  '-File', "`"$keepScript`""
) -join ' '

$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\conhost.exe" -Argument $arguments
# サインインしたとき（再起動のあとの開き直し）と、いまから IntervalMinutes 分ごと（記録）に起動する。
# サインインのトリガーに繰り返しを付けると、次にサインインするまで繰り返しが始まらないので、時刻のトリガーを別に置く。
# どちらもサインインしている間だけ動く（LogonType Interactive）
$trigger = @(
  New-ScheduledTaskTrigger -AtLogOn -User $user
  New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes $IntervalMinutes)
)
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
# 再起動のあとは、ネットワークを待ってから何件も開き直すので長めにとる。前の実行が終わっていなければ次は飛ばす
$settings = New-ScheduledTaskSettingsSet `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 30) `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings `
  -Description "動いている Claude のセッションを ${IntervalMinutes} 分ごとに記録し、再起動のあとサインインしたときに開き直す（$installDir）" `
  -Force | Out-Null
Start-ScheduledTask -TaskName $TaskName

Write-Host "登録しました: $TaskName（スクリプトのコピー: $installDir）"
Write-Host "記録と開き直す予定を見るには: pwsh -File `"$keepScript`" -DryRun"
