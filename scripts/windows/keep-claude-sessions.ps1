<#
.SYNOPSIS
  動いている Claude のセッションを記録しておき、再起動のあとサインインしたときに、記録にあったセッションを開き直す。

.DESCRIPTION
  サインインしたときと、5 分ごと（サインインしている間だけ）にタスク スケジューラから起動する前提（登録は register-keep-claude-sessions.ps1）。

  1. 記録が前の起動のときのものなら（再起動のあと初めての実行）、記録にあったセッションのうち動いていないものを、
     resume-claude-session.ps1 で開き直す。api.anthropic.com につながるまで待ってから始める
  2. いま動いているセッションを記録に書く

  記録するのは、ターミナルで動かした対話型の claude だけ（resume-claude-session.ps1 で開き直したものを含む）。
  claude がプロセスごとに書く ~/.claude/sessions/<PID>.json から読む。次のものは記録しない。
  - デスクトップアプリのセッション: アプリを開けば戻る（アプリは自動では起動しない）
  - 待ち受け（claude remote-control）が開いたセッション: 待ち受けが起動し直せば、アプリから開いたときに戻る

  - 作業の途中（busy）だったセッションも開き直すが、続きは自動では始めない。アプリから「続けて」と送る
  - 開き直せなかったセッションは、次の実行（5 分後）でもう一度試す。MaxAttempts 回失敗したらあきらめてログに残す
  - 開き直したくないセッションは、再起動の前に閉じておく（タスクバーの「Claude Resume - ...」のウィンドウなど）

  記録は %LOCALAPPDATA%\ClaudeRemoteControl\sessions.json、ログは同じフォルダの launcher.log（待ち受けと同じファイル）に出す。

.PARAMETER StateFile
  記録のファイル。

.PARAMETER MaxAttempts
  1 つのセッションを開き直す試みの上限。

.PARAMETER NetworkWaitSec
  再起動のあと、api.anthropic.com につながるまで待つ秒数。

.PARAMETER ResumeScript
  開き直しに使う resume-claude-session.ps1 の場所。

.PARAMETER DryRun
  開き直さず、記録も書かずに、いま動いているセッションと開き直すセッションを表示する。

.EXAMPLE
  pwsh -File .\keep-claude-sessions.ps1 -DryRun
#>
param(
  [string]$StateFile = (Join-Path $env:LOCALAPPDATA 'ClaudeRemoteControl\sessions.json'),
  [int]$MaxAttempts = 3,
  [int]$NetworkWaitSec = 300,
  [string]$ResumeScript = (Join-Path $PSScriptRoot 'resume-claude-session.ps1'),
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'

$logDir = Join-Path $env:LOCALAPPDATA 'ClaudeRemoteControl'
$logFile = Join-Path $logDir 'launcher.log'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

function Write-Log([string]$Message) {
  if ($DryRun) { Write-Host $Message; return }
  $line = '{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
  Add-Content -Path $logFile -Value $line -Encoding utf8
}

# いま動いている、ターミナルの対話型の claude のセッション
function Get-RunningSessions {
  $dir = Join-Path $env:USERPROFILE '.claude\sessions'
  if (-not (Test-Path -LiteralPath $dir)) { return }
  $commandLines = @{}
  Get-CimInstance Win32_Process -Filter "Name='claude.exe'" | ForEach-Object { $commandLines[[int]$_.ProcessId] = $_.CommandLine }

  foreach ($file in Get-ChildItem -LiteralPath $dir -Filter *.json -File) {
    try { $s = Get-Content -LiteralPath $file.FullName -Raw | ConvertFrom-Json -ErrorAction Stop } catch { continue }
    if ($s.kind -ne 'interactive' -or $s.entrypoint -ne 'cli' -or -not $s.sessionId) { continue }
    $proc = Get-Process -Id $s.pid -ErrorAction SilentlyContinue
    if (-not $proc -or $proc.ProcessName -ne 'claude') { continue }
    # 止まったプロセスのファイルが残り、PID が別の claude に使い回されていることがあるので、起動時刻でも確かめる
    if ($s.procStart -and [int64]$proc.StartTime.ToFileTimeUtc() -ne [int64]$s.procStart) { continue }

    # 名前は、開き直したときに付けた Remote Control の名前を優先する（ファイルの name は「inv-5b」のような自動の名前のことがある）
    $name = $null
    $m = [regex]::Match([string]$commandLines[[int]$s.pid], '--remote-control\s+(?:"([^"]+)"|(\S+))')
    if ($m.Success) { $name = if ($m.Groups[1].Success) { $m.Groups[1].Value } else { $m.Groups[2].Value } }
    if (-not $name) { $name = if ($s.name) { $s.name } else { Split-Path -Leaf $s.cwd } }

    [pscustomobject]@{ sessionId = $s.sessionId; name = $name; cwd = $s.cwd; status = $s.status }
  }
}

# 再起動の直後はネットワークがまだつながっていないことがあるので、API に TCP でつながるまで待つ
function Wait-Network([int]$TimeoutSec) {
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    $client = [Net.Sockets.TcpClient]::new()
    try {
      if ($client.ConnectAsync('api.anthropic.com', 443).Wait(5000)) { return $true }
    } catch {
      # 名前の解決に失敗したときなど。少し待ってやり直す
    } finally {
      $client.Dispose()
    }
    Start-Sleep -Seconds 5
  }
  return $false
}

# 起動ごとの ID。ConvertFrom-Json は日時の形の文字列を DateTime に変えてしまい、そのままでは比べられないので、数字だけにする
$lastBoot = (Get-CimInstance Win32_OperatingSystem).LastBootUpTime
$bootId = $lastBoot.ToUniversalTime().ToString('yyyyMMddHHmmss')
$state = $null
if (Test-Path -LiteralPath $StateFile) {
  try {
    $state = Get-Content -LiteralPath $StateFile -Raw | ConvertFrom-Json -ErrorAction Stop
  } catch {
    Write-Log "開き直し: 記録を読めないので作り直します（$StateFile）"
  }
}

# 開き直すセッション。再起動のあと初めての実行なら、前の起動のときに動いていたもの
$pending = [Collections.Generic.List[object]]::new()
$isFirstRunAfterBoot = $state -and [string]$state.bootId -ne $bootId
$candidates = if ($isFirstRunAfterBoot) { @($state.pending) + @($state.sessions) } elseif ($state) { @($state.pending) } else { @() }
foreach ($c in $candidates) {
  if (-not $c -or -not $c.sessionId -or ($pending | Where-Object sessionId -eq $c.sessionId)) { continue }
  $attempts = if ($isFirstRunAfterBoot -or -not $c.attempts) { 0 } else { [int]$c.attempts }
  $pending.Add([pscustomobject]@{ sessionId = $c.sessionId; name = $c.name; cwd = $c.cwd; status = $c.status; attempts = $attempts })
}

$running = @(Get-RunningSessions)
$pending = @($pending | Where-Object { $_.sessionId -notin $running.sessionId })

if ($DryRun) {
  Write-Host "いま動いているセッション: $($running.Count) 件"
  $running | ForEach-Object { Write-Host "  $($_.name)（$($_.sessionId)、$($_.status)）" }
  Write-Host "開き直すセッション: $($pending.Count) 件$(if ($isFirstRunAfterBoot) { '（再起動のあと初めての実行）' })"
  $pending | ForEach-Object { Write-Host "  $($_.name)（$($_.sessionId)、再起動の前は $($_.status)）" }
  return
}

if ($pending.Count -gt 0) {
  if (-not (Wait-Network $NetworkWaitSec)) {
    Write-Log "開き直し: api.anthropic.com に ${NetworkWaitSec} 秒つながらないので、次の実行で試します（$($pending.Count) 件）"
  } else {
    $pwsh = (Get-Command pwsh).Source
    foreach ($s in $pending) {
      $s.attempts++
      $busy = if ($s.status -eq 'busy') { '。再起動の前は作業の途中だった' } else { '' }
      $output = & $pwsh -NoLogo -NoProfile -File $ResumeScript -SessionId $s.sessionId -Name $s.name 2>&1 | ForEach-Object { "$_" }
      $url = $output | Select-String -Pattern 'https://claude\.ai/code/\S+' | ForEach-Object { $_.Matches[0].Value } | Select-Object -First 1
      if ($LASTEXITCODE -eq 0 -and $url) {
        Write-Log "開き直し: $($s.name)（$($s.sessionId)）$url$busy"
      } else {
        $last = ($output | Where-Object { $_ } | Select-Object -Last 1)
        Write-Log "開き直し: 確かめられない（$($s.attempts) 回目）: $($s.name)（$($s.sessionId)）: $last"
      }
    }
  }

  # 開き直しのウィンドウは動いているのにつながったか確かめられなかったものは、動いていれば済んだことにする
  $running = @(Get-RunningSessions)
  $remaining = foreach ($s in $pending) {
    if ($s.sessionId -in $running.sessionId) { continue }
    if ($s.attempts -ge $MaxAttempts) {
      Write-Log "開き直し: $MaxAttempts 回試しても動かないので、あきらめます: $($s.name)（$($s.sessionId)）"
      continue
    }
    $s
  }
  $pending = @($remaining)
}

# 記録を書く。途中で止まっても記録が壊れないよう、別のファイルに書いてから置き換える
$newState = [ordered]@{
  bootId = $bootId
  bootTime = $lastBoot.ToString('yyyy-MM-dd HH:mm:ss')
  updatedAt = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
  sessions = @($running)
  pending = @($pending)
}
$tempFile = "$StateFile.tmp"
$newState | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $tempFile -Encoding utf8
Move-Item -LiteralPath $tempFile -Destination $StateFile -Force
