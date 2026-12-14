<#
.SYNOPSIS
  再起動などで止まった Claude のセッションを、PC に残っている会話の記録から開き直し、スマホの Claude アプリから続けられるようにする。

.DESCRIPTION
  claude --resume <SessionId> --remote-control <Name> を、記録に残っている作業フォルダで、最小化したウィンドウで起動する。

  - claude remote-control の待ち受けは、止まってから約 4 時間を過ぎるとセッションを戻せない。そのときや、
    デスクトップアプリのセッションを PC の前にいないまま開き直したいときに使う
  - Claude は前の会話を読み込んだ状態で始まる。会話の記録に Remote Control のセッション（bridge-session）が残っていれば、
    アプリの元のセッションに同じ URL で戻る。残っていなければ Name の新しいセッションとして出る
    （PC の Claude Code が古いと、アプリには前のメッセージが表示されない）
  - 再起動の前に動いていたセッションを自動で開き直すときは、keep-claude-sessions.ps1 がこのスクリプトを使う
  - タスク スケジューラ経由で起動する。Claude のセッションの中から実行しても、そのセッションの終了に巻き込まれないようにするため
  - タスク名は「Claude Resume (<SessionId>)」。起動するときに、終わった（実行中でない）同じ種類のタスクは削除する

  起動したウィンドウに確認が出ると、答えるまでスマホから使えない（アプリにセッションは出るが、送っても動かない）。
  そのため、起動したあと画面を読み、次の確認に答える。
  - 「Resume this conversation?」（しばらく使っていない大きな会話を再開するか）: 「Resume」で答える。
    5 時間ごとの利用上限の何 % を使うかが表示されるので、それも出力する
  - 「Claude in Chrome extension detected」: --no-chrome を付けて出ないようにしているが、出たら初期値（使わない）で答える

.PARAMETER SessionId
  会話の記録の ID。~/.claude/projects/<フォルダ>/<ID>.jsonl のファイル名。-List で探せる。

.PARAMETER Name
  アプリに出るセッション名。

.PARAMETER List
  最近の会話の記録を、新しい順に一覧にする。

.PARAMETER Days
  -List で、何日前までの記録を出すか。

.PARAMETER ClaudePath
  claude.exe の場所。

.EXAMPLE
  pwsh -File .\resume-claude-session.ps1 -List
  pwsh -File .\resume-claude-session.ps1 -SessionId c591f8b9-dcb8-54d6-8bc1-a00ae148125b -Name 'AI 時代のテスト（再開）'
#>
param(
  [Parameter(Mandatory, ParameterSetName = 'Resume')]
  [string]$SessionId,
  [Parameter(Mandatory, ParameterSetName = 'Resume')]
  [string]$Name,
  [Parameter(Mandatory, ParameterSetName = 'List')]
  [switch]$List,
  [Parameter(ParameterSetName = 'List')]
  [int]$Days = 14,
  [string]$ClaudePath = (Join-Path $env:USERPROFILE '.local\bin\claude.exe')
)

$ErrorActionPreference = 'Stop'

$projectsDir = Join-Path $env:USERPROFILE '.claude\projects'
$taskPrefix = 'Claude Resume'
$pwsh = (Get-Command pwsh).Source

# 会話の記録の先頭から、作業フォルダ（cwd）と最初の依頼を読み取る
function Read-Transcript([IO.FileInfo]$File) {
  $cwd = $null
  $first = $null
  foreach ($line in (Get-Content -LiteralPath $File.FullName -TotalCount 80)) {
    try { $o = $line | ConvertFrom-Json -ErrorAction Stop } catch { continue }
    if (-not $cwd -and $o.cwd) { $cwd = $o.cwd }
    if (-not $first -and $o.type -eq 'user') {
      # 先頭が < のものは、システムが差し込んだ文なので飛ばす
      $text = @($o.message.content) | ForEach-Object { if ($_ -is [string]) { $_ } elseif ($_.type -eq 'text') { $_.text } } |
        Where-Object { $_ -and $_ -notmatch '^\s*<' } | Select-Object -First 1
      if ($text) { $first = ($text -replace '\s+', ' ').Trim() }
    }
    if ($cwd -and $first) { break }
  }
  [pscustomobject]@{ Cwd = $cwd; First = $first }
}

function Get-Transcripts {
  Get-ChildItem -LiteralPath $projectsDir -Recurse -Filter *.jsonl -File |
    Where-Object { $_.FullName -notmatch '\\subagents\\' }
}

# 別のプロセスのコンソールにつないで、画面を読む（Read）か Enter を送る（Enter）。
# コンソールをつなぎ直すとそのプロセス自身のコンソールが外れるので、別の pwsh で動かす
$consoleHelper = @'
Add-Type -Namespace ClaudeResume -Name Con -MemberDefinition @"
[DllImport("kernel32.dll")] public static extern bool FreeConsole();
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool AttachConsole(uint pid);
[DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
public static extern IntPtr CreateFileW(string name, uint access, uint share, IntPtr sa, uint disp, uint flags, IntPtr tmpl);
[StructLayout(LayoutKind.Sequential)] public struct COORD { public short X; public short Y; }
[StructLayout(LayoutKind.Sequential)] public struct SMALL_RECT { public short Left; public short Top; public short Right; public short Bottom; }
[StructLayout(LayoutKind.Sequential)] public struct CSBI { public COORD Size; public COORD Cursor; public ushort Attr; public SMALL_RECT Window; public COORD Max; }
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool GetConsoleScreenBufferInfo(IntPtr h, out CSBI info);
[DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
public static extern bool ReadConsoleOutputCharacterW(IntPtr h, System.Text.StringBuilder buf, uint len, COORD at, out uint read);
[StructLayout(LayoutKind.Explicit, CharSet = CharSet.Unicode)]
public struct INPUT_RECORD {
  [FieldOffset(0)] public ushort EventType;
  [FieldOffset(4)] public int bKeyDown;
  [FieldOffset(8)] public ushort wRepeatCount;
  [FieldOffset(10)] public ushort wVirtualKeyCode;
  [FieldOffset(12)] public ushort wVirtualScanCode;
  [FieldOffset(14)] public char UnicodeChar;
  [FieldOffset(16)] public uint dwControlKeyState;
}
[DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
public static extern bool WriteConsoleInputW(IntPtr h, INPUT_RECORD[] records, uint count, out uint written);
"@
$readWrite = [uint32]3221225472  # GENERIC_READ | GENERIC_WRITE
[void][ClaudeResume.Con]::FreeConsole()
if (-not [ClaudeResume.Con]::AttachConsole([uint32]$ProcessId)) { exit 1 }
if ($Mode -eq 'Enter') {
  $h = [ClaudeResume.Con]::CreateFileW('CONIN$', $readWrite, [uint32]3, [IntPtr]::Zero, [uint32]3, [uint32]0, [IntPtr]::Zero)
  $records = foreach ($down in 1, 0) {
    $r = New-Object ClaudeResume.Con+INPUT_RECORD
    $r.EventType = 1; $r.bKeyDown = $down; $r.wRepeatCount = 1
    $r.wVirtualKeyCode = 0x0D; $r.wVirtualScanCode = 0x1C; $r.UnicodeChar = [char]13
    $r
  }
  $written = 0
  [void][ClaudeResume.Con]::WriteConsoleInputW($h, [ClaudeResume.Con+INPUT_RECORD[]]$records, [uint32]2, [ref]$written)
} else {
  $h = [ClaudeResume.Con]::CreateFileW('CONOUT$', $readWrite, [uint32]3, [IntPtr]::Zero, [uint32]3, [uint32]0, [IntPtr]::Zero)
  $info = New-Object ClaudeResume.Con+CSBI
  [void][ClaudeResume.Con]::GetConsoleScreenBufferInfo($h, [ref]$info)
  $lines = for ($y = $info.Window.Top; $y -le $info.Window.Bottom; $y++) {
    $sb = New-Object System.Text.StringBuilder ($info.Size.X)
    $at = New-Object ClaudeResume.Con+COORD
    $at.Y = [int16]$y
    $read = 0
    [void][ClaudeResume.Con]::ReadConsoleOutputCharacterW($h, $sb, [uint32]$info.Size.X, $at, [ref]$read)
    $sb.ToString()
  }
  Set-Content -LiteralPath $OutFile -Value ($lines -join "`n") -Encoding utf8
}
[void][ClaudeResume.Con]::FreeConsole()
'@

function Invoke-ConsoleHelper([int]$ProcessId, [ValidateSet('Read', 'Enter')][string]$Mode) {
  $outFile = Join-Path $env:TEMP "claude-resume-screen-$ProcessId.txt"
  Remove-Item -LiteralPath $outFile -ErrorAction SilentlyContinue
  $code ="`$ProcessId = $ProcessId; `$Mode = '$Mode'; `$OutFile = '$outFile'`n$consoleHelper"
  $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($code))
  # 出力をファイルに向けておかないと、つなぎ直しのときに AttachConsole が失敗する
  Start-Process -FilePath $pwsh -ArgumentList '-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', $encoded `
    -WindowStyle Hidden -Wait -RedirectStandardOutput (Join-Path $env:TEMP 'claude-resume-helper.log')
  if ($Mode -eq 'Read' -and (Test-Path -LiteralPath $outFile)) {
    (Get-Content -LiteralPath $outFile -Raw) -replace '\s+', ' '
  }
}

if ($List) {
  Get-Transcripts |
    Where-Object { $_.LastWriteTime -gt (Get-Date).AddDays(-$Days) } |
    Sort-Object LastWriteTime -Descending |
    ForEach-Object {
      $t = Read-Transcript $_
      $first = if ($t.First) { $t.First.Substring(0, [Math]::Min(30, $t.First.Length)) } else { '' }
      $folder = if ($t.Cwd) { Split-Path -Leaf $t.Cwd } else { '?' }
      '{0}  {1}  {2,-24}  {3}' -f $_.LastWriteTime.ToString('MM/dd HH:mm'), $_.BaseName, $folder, $first
    }
  return
}

$file = Get-Transcripts | Where-Object { $_.BaseName -eq $SessionId } | Select-Object -First 1
if (-not $file) { throw "会話の記録が見つからない: $SessionId（-List で探す）" }
$workDir = (Read-Transcript $file).Cwd
if (-not $workDir -or -not (Test-Path -LiteralPath $workDir)) { throw "作業フォルダが見つからない: $workDir" }

$running = Get-CimInstance Win32_Process -Filter "Name='claude.exe'" | Where-Object { $_.CommandLine -match [regex]::Escape($SessionId) }
if ($running) { throw "このセッションはもう動いている（PID $($running.ProcessId -join ', ')）" }

# 終わったタスクを片付ける
Get-ScheduledTask -TaskName "$taskPrefix (*)" -ErrorAction SilentlyContinue |
  Where-Object State -ne 'Running' |
  ForEach-Object { Unregister-ScheduledTask -TaskName $_.TaskName -Confirm:$false }

# 名前に日本語や引用符が入っても崩れないよう、実行する内容は -EncodedCommand で渡す
$q = { param($s) "'" + ($s -replace "'", "''") + "'" }
$command = @(
  "`$Host.UI.RawUI.WindowTitle = $(& $q "Claude Resume - $Name")"
  "Set-Location -LiteralPath $(& $q $workDir)"
  "& $(& $q $ClaudePath) --resume $(& $q $SessionId) --remote-control $(& $q $Name) --no-chrome"
) -join '; '
$encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($command))

$user = "$env:USERDOMAIN\$env:USERNAME"
$taskName = "$taskPrefix ($SessionId)"
$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\conhost.exe" `
  -Argument "`"$pwsh`" -NoLogo -NoProfile -WindowStyle Minimized -EncodedCommand $encoded" -WorkingDirectory $workDir
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $taskName -Action $action -Principal $principal -Settings $settings `
  -Description "止まったセッションを開き直し、Remote Control でスマホから続けられるようにする: $Name（$workDir）" `
  -Force | Out-Null
Start-ScheduledTask -TaskName $taskName

$proc = $null
$deadline = (Get-Date).AddSeconds(30)
while (-not $proc -and (Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 1
  $proc = Get-CimInstance Win32_Process -Filter "Name='claude.exe'" |
    Where-Object { $_.CommandLine -match [regex]::Escape($SessionId) } | Select-Object -First 1
}
if (-not $proc) { throw "起動しなかった。タスク「$taskName」のウィンドウを見る" }

# 起動時の確認に答え、Remote Control につながるまで待つ
$url = $null
$deadline = (Get-Date).AddSeconds(120)
while (-not $url -and (Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 5
  $screen = Invoke-ConsoleHelper $proc.ProcessId 'Read'
  if ($screen -match 'Resume this conversation\?') {
    $m = [regex]::Match($screen, 'inactive for (.+?) and is ([\d.]+k?) tokens long\. Resuming it will use about (\d+%)')
    Write-Host "「Resume this conversation?」に Resume で答えます（$($m.Groups[1].Value) 使っていない、$($m.Groups[2].Value) トークン、続けると 5 時間の上限の約 $($m.Groups[3].Value) を使う）"
    Invoke-ConsoleHelper $proc.ProcessId 'Enter'
    continue
  }
  if ($screen -match 'Claude in Chrome extension detected') {
    Write-Host '「Claude in Chrome」の確認に、初期値（使わない）で答えます'
    Invoke-ConsoleHelper $proc.ProcessId 'Enter'
    continue
  }
  if ($screen -match 'remote-control is active') {
    $url = [regex]::Match($screen, 'https://claude\.ai/code/session_\w+').Value
  }
}

if (-not $url) {
  Write-Warning "Remote Control につながったか確かめられなかった。RDP でタスクバーの「Claude Resume - $Name」のウィンドウを見る"
  return
}
Write-Host "開き直しました: $Name（$workDir）"
Write-Host "  $url"
Write-Host '閉じるときは、タスクバーの「Claude Resume - ...」のウィンドウを閉じる'
