<#
.SYNOPSIS
  オーケストレーター（Claude Code のカスタム agent）を、Even Terminal の下で起動する。

.DESCRIPTION
  1. オーケストレーターがもう動いていないかを確かめる（動いている間にワークツリーをそろえ直さないように、最初に見る）
  2. オーケストレーター専用のワークツリー（決まりは <リポジトリ>\.claude\worktrees\orchestrator）を用意し、
     -Ref（決まりは origin/main）の最新にそろえる。
     オーケストレーターはここで claude --cloud を動かすので、いつも「コミットしていない変更がない main」にしておく
     （Windows の claude --cloud は、変更ごと上げることがあるため）。
     ほかのセッションが本体のフォルダーのブランチを切り替えても、オーケストレーターは変わらない
  3. Even Terminal が動いているか（127.0.0.1:<Port>/health）を確かめる
  4. ワークツリーの lab\g2-watch-remote\orchestrator で、次を動かす。
       even-terminal claude --agent orchestrator --add-dir <リポジトリの親> -n orchestrator
     Even Terminal の下で動くので、G2 の Terminal Mode と G2 Watch Remote から、読む・承認する・話しかけることができる。
     even-terminal claude は、動いている Even Terminal に Claude Code の CLI をつなぐ（provider は claude と決まる）。
     0.20 で既定の provider が codex になっていても、オーケストレーターは Claude Code で動く
     権限とフック（guard.mjs）は、このフォルダーの .claude\settings.json にある。
     --settings で渡さないのは、G2 からの開き直しや再起動のあとの開き直し（claude --resume だけ）でも効くようにするため

  -Install は、どこからでも打てる短いコマンド g2orch を、PowerShell のプロファイルに足す（1 回だけ）。
  -Uninstall は、それを消す（ワークツリーは残す）。

.EXAMPLE
  g2orch                # 起動する（いまのウィンドウで）
  g2orch -Continue      # 前のオーケストレーターの会話を続ける
  g2orch -NewWindow     # Windows Terminal の新しいウィンドウで起動する
  g2orch -DryRun        # 動かすコマンドを出すだけ
  pwsh -File .\lab\g2-watch-remote\orchestrator\start-orchestrator.ps1 -Install
  pwsh -File .\lab\g2-watch-remote\orchestrator\start-orchestrator.ps1 -Install -Ref origin/<ブランチ>  # マージの前に試す
#>
param(
  [string]$Ref = 'origin/main',
  [string]$WorktreePath,
  [int]$Port = 3456,
  [switch]$Continue,
  [switch]$NewWindow,
  [switch]$Force,
  [switch]$DryRun,
  [switch]$Install,
  [switch]$Uninstall,
  # -NewWindow で開いたウィンドウの中から呼ぶとき（ワークツリーはそろえ済み）
  [switch]$SkipUpdate
)

$ErrorActionPreference = 'Stop'
$relative = 'lab\g2-watch-remote\orchestrator'

# リポジトリの本体の場所（ワークツリーの中から動かしても、本体を指す）
$commonDir = git -C $PSScriptRoot rev-parse --path-format=absolute --git-common-dir
if ($LASTEXITCODE -ne 0) { throw 'このスクリプトは、git のリポジトリの中から動かしてください' }
$repoRoot = (Resolve-Path -LiteralPath (Split-Path -Parent $commonDir)).Path
if (-not $WorktreePath) { $WorktreePath = Join-Path $repoRoot '.claude\worktrees\orchestrator' }
$orchDir = Join-Path $WorktreePath $relative
$launcher = Join-Path $orchDir 'start-orchestrator.ps1'

function Update-Worktree {
  git -C $repoRoot fetch --quiet origin
  if ($LASTEXITCODE -ne 0) { Write-Warning 'git fetch に失敗しました。手元にある版で続けます' }
  $marker = "${Ref}:lab/g2-watch-remote/orchestrator/start-orchestrator.ps1"
  if (-not (Test-Path -LiteralPath $WorktreePath)) {
    git -C $repoRoot cat-file -e $marker 2>$null
    if ($LASTEXITCODE -ne 0) { throw "$Ref にはオーケストレーターがありません。-Ref で、オーケストレーターがあるブランチを指定してください" }
    git -C $repoRoot worktree add --quiet --detach $WorktreePath $Ref
    if ($LASTEXITCODE -ne 0) { throw 'ワークツリーを作れませんでした' }
    Write-Host "ワークツリーを作りました: $WorktreePath（$Ref）"
    return
  }
  $dirty = git -C $WorktreePath status --porcelain --untracked-files=no
  if ($dirty) {
    Write-Warning 'オーケストレーターのワークツリーに、コミットしていない変更があります。そのまま使います（claude --cloud は止まります）'
    return
  }
  git -C $repoRoot cat-file -e $marker 2>$null
  if ($LASTEXITCODE -ne 0) {
    Write-Warning "$Ref にはオーケストレーターがまだないので、いまの版のまま使います"
    return
  }
  git -C $WorktreePath checkout --quiet --detach $Ref
  if ($LASTEXITCODE -ne 0) { throw "ワークツリーを $Ref にそろえられませんでした" }
}

if ($Install -or $Uninstall) {
  $begin = '# >>> g2-orchestrator >>>'
  $end = '# <<< g2-orchestrator <<<'
  $profilePath = $PROFILE.CurrentUserAllHosts
  # 空のファイルでは Get-Content -Raw が $null を返すので、'' にする
  $text = if (Test-Path -LiteralPath $profilePath) { (Get-Content -LiteralPath $profilePath -Raw) ?? '' } else { '' }
  $pattern = "(?s)\r?\n*$([regex]::Escape($begin)).*?$([regex]::Escape($end))\r?\n?"
  $text = [regex]::Replace($text, $pattern, "`n").TrimEnd()
  if ($Install) {
    Update-Worktree
    $quoted = "'" + ($launcher -replace "'", "''") + "'"
    $block = @(
      $begin
      '# オーケストレーターを起動する（lab/g2-watch-remote/orchestrator/README.md）'
      "function Start-G2Orchestrator { & $quoted @args }"
      'Set-Alias -Name g2orch -Value Start-G2Orchestrator'
      $end
    ) -join "`n"
    $text = ($text ? "$text`n`n" : '') + $block
  }
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $profilePath) | Out-Null
  Set-Content -LiteralPath $profilePath -Value "$text`n" -Encoding utf8 -NoNewline
  if ($Install) {
    Write-Host "プロファイルに g2orch を足しました: $profilePath"
    Write-Host '新しい PowerShell のウィンドウで g2orch と打つと起動します（いまのウィンドウでは . $PROFILE.CurrentUserAllHosts のあと）'
  } else {
    Write-Host "プロファイルから g2orch を消しました: $profilePath"
  }
  return
}

foreach ($command in 'git', 'even-terminal', 'claude', 'node', 'gh') {
  if (-not (Get-Command $command -ErrorAction SilentlyContinue)) { throw "$command が見つかりません" }
}

# 2 つ目を立てない（Watch で話した指示の送り先が分からなくなるため）。
# 動いているオーケストレーターのワークツリーをそろえ直さないように、Update-Worktree より前に確かめる
function Get-NormalizedPath([string]$path) {
  try {
    return [System.IO.Path]::GetFullPath($path).TrimEnd('\', '/').Replace('/', '\').ToLowerInvariant()
  } catch {
    return $null
  }
}

if (-not $Force -and -not $SkipUpdate) {
  $running = @()
  # セッションの名前に日本語があると、コンソールの文字コードのままでは JSON が崩れるので、UTF-8 で読む
  $previousEncoding = [Console]::OutputEncoding
  try {
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    $sessions = (claude agents --json | Out-String) | ConvertFrom-Json
    $target = Get-NormalizedPath $orchDir
    $running = @($sessions | Where-Object { $_.cwd -and (Get-NormalizedPath $_.cwd) -eq $target })
  } catch {
    Write-Warning "動いているセッションを確かめられませんでした（$($_.Exception.Message)）"
  } finally {
    [Console]::OutputEncoding = $previousEncoding
  }
  if ($running.Count -gt 0) {
    Write-Error 'オーケストレーターはもう動いています。2 つ目を立てるときは -Force を付けてください'
    exit 1
  }
}

if (-not $SkipUpdate) { Update-Worktree }
if (-not (Test-Path -LiteralPath (Join-Path $orchDir '.claude\agents\orchestrator.md'))) {
  throw "オーケストレーターの定義が見つかりません: $orchDir"
}

# Even Terminal（オーケストレーターの出入り口）が動いているか。
# 0.20 は /health に 200 で答える。0.10 には /health がなく 404 になるので、それも動いているとみなす
try {
  $health = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/health" -TimeoutSec 3 -SkipHttpErrorCheck
} catch {
  Write-Error "Even Terminal が動いていません（127.0.0.1:$Port）。先に Even Terminal を起動してください（例: even-terminal --tailscale --provider claude）"
  exit 1
}
if ($health.StatusCode -ne 200 -and $health.StatusCode -ne 404) {
  Write-Warning "Even Terminal の /health の答えが予想と違います（HTTP $($health.StatusCode)）。そのまま続けます（くわしくは hub で npm run check:et）"
}
if ($Port -ne 3456) { $env:EVEN_TERMINAL_PORT = "$Port" }

$devRoot = Split-Path -Parent $repoRoot
$claudeArgs = @('--agent', 'orchestrator', '--add-dir', $devRoot, '-n', 'orchestrator')
if ($Continue) { $claudeArgs += '--continue' }
if ($DryRun) {
  if ($NewWindow) { Write-Host 'Windows Terminal の新しいウィンドウで、次を動かします' }
  Write-Host "フォルダー: $orchDir"
  Write-Host "コマンド: even-terminal claude $($claudeArgs -join ' ')"
  return
}

if ($NewWindow) {
  if ($orchDir -match '[;"]') { throw "フォルダーの名前に ; か `" があると、Windows Terminal に渡せません: $orchDir" }
  $rest = @('-SkipUpdate', '-Port', "$Port")
  # 新しいウィンドウの中では既定のワークツリーを探すので、指定した場所を引き継ぐ
  if ($PSBoundParameters.ContainsKey('WorktreePath')) { $rest += @('-WorktreePath', $WorktreePath) }
  if ($Continue) { $rest += '-Continue' }
  & wt.exe -w new --title orchestrator -d $orchDir pwsh -NoExit -File $launcher @rest
  Write-Host 'Windows Terminal の新しいウィンドウで起動しました'
  return
}

$Host.UI.RawUI.WindowTitle = 'orchestrator'
Push-Location -LiteralPath $orchDir
try {
  & even-terminal claude @claudeArgs
} finally {
  Pop-Location
}
