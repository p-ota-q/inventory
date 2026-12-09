<#
.SYNOPSIS
  再起動のあとの自動サインインで開いた画面を、すぐにロックする。

.DESCRIPTION
  自動サインイン（netplwiz や Sysinternals Autologon）を設定すると、再起動のあと誰でも操作できる画面が開いたままになる。
  サインインしたときにタスク スケジューラから起動し（登録は register-lock-after-autologon.ps1）、
  次の両方に当てはまるときだけロックする。

  - 本体の画面（コンソール）のセッションである。RDP で入ったときはロックしない
  - Windows が起動してから MaxUptimeMinutes 分以内である。あとで本体の前でサインインし直したときはロックしない

  ロックしても、サインインしたままなので、サインイン時に起動するほかのタスク（claude remote-control の待ち受けなど）は動く。
  ログは %LOCALAPPDATA%\ClaudeRemoteControl\launcher.log に出す（待ち受けのログと同じファイル）。

.PARAMETER MaxUptimeMinutes
  起動してからこの分数以内のサインインを、自動サインインとみなす。

.PARAMETER DryRun
  ロックせず、判定の結果だけを表示する。

.EXAMPLE
  pwsh -File .\lock-after-autologon.ps1 -DryRun
#>
param(
  [int]$MaxUptimeMinutes = 10,
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'

$logDir = Join-Path $env:LOCALAPPDATA 'ClaudeRemoteControl'
$logFile = Join-Path $logDir 'launcher.log'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

function Write-Log([string]$Message) {
  $line = '{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
  Add-Content -Path $logFile -Value $line -Encoding utf8
}

Add-Type -Namespace Win32 -Name Workstation -MemberDefinition @'
[DllImport("kernel32.dll")]
public static extern uint WTSGetActiveConsoleSessionId();

[DllImport("user32.dll", SetLastError = true)]
public static extern bool LockWorkStation();
'@

$sessionId = (Get-Process -Id $PID).SessionId
$consoleSessionId = [Win32.Workstation]::WTSGetActiveConsoleSessionId()
$uptime = (Get-Date) - (Get-CimInstance Win32_OperatingSystem).LastBootUpTime

$isConsole = $sessionId -eq $consoleSessionId
$isJustBooted = $uptime.TotalMinutes -le $MaxUptimeMinutes
$summary = 'セッション {0}（コンソールは {1}）、起動から {2:N1} 分' -f $sessionId, $consoleSessionId, $uptime.TotalMinutes

if (-not ($isConsole -and $isJustBooted)) {
  $reason = if (-not $isConsole) { '本体の画面のセッションではない' } else { "起動から ${MaxUptimeMinutes} 分を過ぎている" }
  $message = "ロックしない: $reason（$summary）"
  if ($DryRun) { Write-Host $message } else { Write-Log $message }
  return
}

if ($DryRun) {
  Write-Host "ロックする（$summary）"
  return
}

if ([Win32.Workstation]::LockWorkStation()) {
  Write-Log "ロック: 起動直後の自動サインインのため、画面をロックしました（$summary）"
} else {
  $code = [Runtime.InteropServices.Marshal]::GetLastWin32Error()
  Write-Log "ロックに失敗: LockWorkStation のエラー $code（$summary）"
  exit 1
}
