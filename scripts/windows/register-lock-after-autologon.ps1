<#
.SYNOPSIS
  再起動のあとの自動サインインで開いた画面をロックするタスクを、タスク スケジューラに登録する。

.DESCRIPTION
  lock-after-autologon.ps1 を、サインインしたときにすぐ（待たずに）、ウィンドウを出さずに起動する。
  ロックするかどうかはスクリプトの中で判定する（本体の画面のセッションで、起動の直後のときだけ）。
  自動サインインを設定する前に登録しておく。
  管理者権限は不要（自分のユーザーで、サインイン中だけ動くタスクとして登録する）。
  同じ名前のタスクがあれば上書きする。-Unregister で削除する。

.EXAMPLE
  pwsh -File .\register-lock-after-autologon.ps1
  pwsh -File .\register-lock-after-autologon.ps1 -Unregister
#>
param(
  [string]$TaskName = 'Lock after autologon',
  [switch]$Unregister
)

$ErrorActionPreference = 'Stop'

if ($Unregister) {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
  Write-Host "削除しました: $TaskName"
  return
}

$lockScript = Join-Path $PSScriptRoot 'lock-after-autologon.ps1'
$pwsh = (Get-Command pwsh).Source
$user = "$env:USERDOMAIN\$env:USERNAME"

# conhost の --headless でウィンドウを出さない（RDP で入るたびに画面がちらつかないように）
$arguments = @(
  '--headless', "`"$pwsh`"", '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
  '-File', "`"$lockScript`""
) -join ' '

$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\conhost.exe" -Argument $arguments
# 画面が開いたままの時間を短くするため、サインインしたらすぐに起動する
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
# 起動直後は CPU が混み合うので、優先度を通常（4）に上げる。既定は通常より低い 7
$settings = New-ScheduledTaskSettingsSet `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 5) `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -MultipleInstances IgnoreNew `
  -Priority 4

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings `
  -Description '再起動のあとの自動サインインで開いた画面を、すぐにロックする（本体の画面で、起動の直後のときだけ）' `
  -Force | Out-Null

Write-Host "登録しました: $TaskName"
Write-Host "判定だけ確かめるには: pwsh -File `"$lockScript`" -DryRun"
