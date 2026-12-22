# 据え置き PC にスマホ・ノート PC からリモート接続する

> - **結論**: 端末どうしは Tailscale、画面は RDP、Claude のセッションは Remote Control でつなぐ。
> - **読むとき**: 据え置きの Windows PC を、スマホやノート PC から外でも使いたいとき。
> - **判断ガイド**: [PC・デバイス](../../guides/devices.md)

Tailscale + RDP + Remote Control

## 概要

蓋を閉じて据え置きにしたノート PC に、持ち運び用のノート PC やスマホから接続するための設定メモ。

- 端末どうしは **Tailscale** でつなぐ。
  ルーターのポートを開けずに、家の外からでも自分の端末だけで閉じたネットワークを作れる
- PC の画面そのものは、**Windows 11 Pro 標準のリモートデスクトップ（RDP）** で操作する。
  受け付けるのは Tailscale からの接続だけにしてある
- Claude のセッションは **Remote Control** で、スマホやノート PC からそのまま続ける。
  `claude remote-control` を常駐させてあるので、スマホから新しいセッションも始められる

> このリポジトリは公開されているため、Tailscale の IP アドレス、tailnet 名、アカウントのメールアドレスはここに書かない。
> 端末の名前とフォルダの場所も、`<据え置き PC の名前>` や `C:\path\to\inventory` のように置き換えている。
> 必要なときは Tailscale の管理画面（Machines）か、各端末で `tailscale status` を実行して確認する。

```mermaid
flowchart LR
  subgraph tailnet["Tailscale（自分の端末だけのネットワーク）"]
    host["据え置き PC<br/>Windows 11 Pro"]
    surface["持ち運び用ノート PC"]
    phone["スマホ"]
  end
  claude["claude.ai<br/>Remote Control"]

  surface -->|"RDP（リモート デスクトップ接続 / Windows App）"| host
  phone -->|"RDP（Windows App）"| host
  host <-->|"Claude のセッション"| claude
  surface -->|"Claude アプリ / ブラウザ"| claude
  phone -->|"Claude アプリ"| claude
```

## 端末と現在の状態

- **据え置き PC（ASUS Vivobook 16、Windows 11 Pro）**
  - Tailscale 上の名前: `<据え置き PC の名前>`
  - 役割: 接続される側
  - 状態: Tailscale（無人モード）、RDP 有効（Tailscale からのみ）、再起動のあと自動でサインインしてすぐロック
- **持ち運び用ノート PC（Surface）**
  - Tailscale 上の名前: `<ノート PC の名前>`
  - 役割: 接続する側
  - 状態: Tailscale 導入済み
- **スマホ（Pixel 9a）**
  - Tailscale 上の名前: `<スマホの名前>`
  - 役割: 接続する側
  - 状態: Tailscale 導入済み（使うときだけ VPN をオンにする）

MagicDNS が有効なので、tailnet の中では IP アドレスの代わりに `<据え置き PC の名前>` のような名前で接続できる。

## 据え置き PC 側の設定

### 1. 電源設定（蓋を閉じてもスリープしない）

電源につないでいる間は、蓋を閉じても、モニターやキーボードを外してもスリープしないようにしてある。

| 項目 | 電源接続時 | バッテリー時 |
|---|---|---|
| 蓋を閉じたとき | 何もしない | スリープ |
| 自動スリープ | しない | 1 時間 |
| 自動休止状態 | しない | 6 時間 |
| 画面を消すまで | 消さない | 1 時間 |

バッテリー時の設定は、停電やアダプターが抜けたときにバッテリーを使い切らないための守りとしてそのままにしている。
その代わり、**電源が抜けるとスリープしてリモート接続が切れ、蓋を開けるか電源ボタンを押すまで戻らない**。

確認コマンド（PowerShell）:

```powershell
# 蓋を閉じたときの動作（LIDACTION）。AC が 0 なら「何もしない」
powercfg /qh SCHEME_CURRENT SUB_BUTTONS

# 自動スリープ・休止状態の時間。AC が 0 なら「しない」
powercfg /q SCHEME_CURRENT SUB_SLEEP
```

### 2. Tailscale

1. 公式パッケージをインストールする（UAC の確認が出たら「はい」）

   ```powershell
   winget install --id Tailscale.Tailscale -e --source winget
   ```

2. **無人モード**で起動し、表示された URL をブラウザで開いてログインする

   ```powershell
   & 'C:\Program Files\Tailscale\tailscale.exe' up --unattended
   ```

   無人モードにしておくと、Windows からサインアウトしたときや、再起動してまだサインインしていないときでも Tailscale がつながったままになる。
   据え置き PC では必須。
   あとから切り替える場合は `tailscale set --unattended` でもよい。

3. 確認する

   ```powershell
   $ts = 'C:\Program Files\Tailscale\tailscale.exe'
   & $ts status                  # 端末の一覧と接続状態
   & $ts debug prefs             # "ForceDaemon": true なら無人モード
   & $ts ping -c 3 <ノート PC の名前>   # 別の端末に届くか
   ```

### 3. Windows 11 Pro へのアップグレード

Home は RDP で接続される側になれないため、Pro にした。

1. BitLocker の回復キーが Microsoft アカウントに保存されているか確認する（[Microsoft アカウントの回復キーのページ](https://account.microsoft.com/devices/recoverykey)）。
   Pro にするとドライブの暗号化が BitLocker の扱いになるため
2. 「設定 → システム → ライセンス認証 → Windows のエディションをアップグレード → Microsoft Store を開く」から購入する（約 1.4 万円）
3. 再起動すると Pro になる。
   アプリやデータはそのまま残る

### 4. RDP を Tailscale 限定で有効にする

「ターミナル (管理者)」で次をまとめて実行する。
**ファイアウォールを先に絞ってから RDP を有効にする**ので、Wi-Fi の LAN から接続できる状態が一瞬もできない。

```powershell
# 1. RDP の受け付けを Tailscale のアドレス（100.64.0.0/10, fd7a:115c:a1e0::/48）からだけに制限する
Set-NetFirewallRule -Name RemoteDesktop-UserMode-In-TCP,RemoteDesktop-UserMode-In-UDP,RemoteDesktop-Shadow-In-TCP,RemoteDesktop-In-TCP-WSS -RemoteAddress 100.64.0.0/10,fd7a:115c:a1e0::/48

# 2. RDP を有効にし、ネットワーク レベル認証（接続前にパスワードを確認する仕組み）を必須にする
Set-ItemProperty 'HKLM:\System\CurrentControlSet\Control\Terminal Server' -Name fDenyTSConnections -Value 0
Set-ItemProperty 'HKLM:\System\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp' -Name UserAuthentication -Value 1
Enable-NetFirewallRule -Name RemoteDesktop-UserMode-In-TCP,RemoteDesktop-UserMode-In-UDP

# 3. 「Microsoft アカウント用に Windows Hello サインインのみを許可する」をオフにする
Set-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\PasswordLess\Device' -Name DevicePasswordLessBuildVersion -Value 0
```

そのあと `Win + L` でロックし、「サインイン オプション」の鍵のアイコンから **Microsoft アカウントのパスワードで一度サインインする**。
RDP では PIN や顔認証が使えず、パスワードを PC に覚えさせておく必要があるため。

補足:

- 使わない「シャドウ」（画面を横から見る機能）と WebSocket 経由の規則は、無効のまま同じ範囲に絞ってある
- Tailscale 自身も「Tailscale-In」という規則を作り、この PC の Tailscale アドレス宛ての受信をすべて許可している。
  tailnet には自分の端末しかないので問題ないが、ほかの人を tailnet に招待するときは Tailscale の ACL で絞る

確認コマンド（PowerShell、管理者でなくてよい）:

```powershell
# 0 なら RDP 有効
(Get-ItemProperty 'HKLM:\System\CurrentControlSet\Control\Terminal Server').fDenyTSConnections

# 規則が有効で、RemoteAddress が Tailscale の範囲になっているか
Get-NetFirewallRule -Name 'RemoteDesktop*' | ForEach-Object {
  [pscustomobject]@{
    Name          = $_.Name
    Enabled       = $_.Enabled
    RemoteAddress = (($_ | Get-NetFirewallAddressFilter).RemoteAddress -join ', ')
  }
}
```

### 5. Claude（Remote Control）

- Claude デスクトップアプリの「新しいセッションを自動で Remote Control につなぐ」をオンにしてある
- セッションは claude.ai/code や Claude アプリ（スマホ）からそのまま続けられる
- 「作業中はスリープさせない」もオン（ただしこれは蓋を閉じたときのスリープは止めないので、上の電源設定が必要）

#### スマホから新しいセッションを始める

`claude remote-control` の常駐

デスクトップアプリの設定だけでは、PC で始めたセッションを続けることしかできない。
スマホから**新しい**セッションを始めるために、CLI の `claude remote-control` をサインイン時に自動で起動して、`C:\path\to\inventory` で待ち受けさせている。
待ち受けている間は、スマホの Claude アプリ（Code）にこのフォルダが出て、そこから新しいセッションを始められる。
処理は据え置き PC の上で動く。

```mermaid
flowchart LR
  logon["Windows にサインイン"] -->|"30 秒後"| task["タスク スケジューラ<br/>Claude Remote Control (inv)"]
  task --> start["start-claude-remote-control.ps1<br/>（最小化したウィンドウ）"]
  start --> rc["claude remote-control<br/>リポジトリのフォルダで待ち受け"]
  rc -->|"終了した、または接続が 5 分ない<br/>→ 30 秒後に起動し直す"| start
  phone["スマホの Claude アプリ"] -->|"新しいセッション"| rc
```

使っているスクリプト（`scripts/windows/`）:

- `start-claude-remote-control.ps1`: `claude remote-control` を起動し、終了したら 30 秒後に起動し直す。
  プロセスが残ったままサーバーとの接続が 5 分ない場合も、切れたとみなして起動し直す。
  `-Stop` で止める。
  ログは `%LOCALAPPDATA%\ClaudeRemoteControl\launcher.log`
- `register-claude-remote-control.ps1`: 上をサインイン時に起動するタスクを登録する（管理者権限は不要）。
  3 日で止まる既定の制限を外し、二重起動しないようにしてある
- `lock-after-autologon.ps1`: 再起動のあとの自動サインインで開いた画面をすぐロックする（下の「6.」）。
  本体の画面のセッションで、起動してから 10 分以内のときだけロックする
- `register-lock-after-autologon.ps1`: 上をサインインしたらすぐ、ウィンドウを出さずに起動するタスク「Lock after autologon」を登録する（管理者権限は不要）
- `resume-claude-session.ps1`: 止まったセッションを PC に残っている会話の記録から開き直し、スマホから続けられるようにする（下の「PC が再起動したときのセッション」）。
  `-List` で記録の一覧を出す

初回の準備:

1. CLI でサインインする。
   **デスクトップアプリとは別にサインインが必要**（未サインインだと `You must be logged in to use Remote Control.` で終了する）

   ```powershell
   claude auth login
   ```

2. 待ち受けるフォルダを、ユーザーの環境変数 `CLAUDE_RC_WORKDIR` に入れておく。
   スクリプトは `-WorkDir` を省くとこの値を使う（フォルダの場所をリポジトリに書かないため）。
   設定したあとに開いたターミナルから読める

   ```powershell
   [Environment]::SetEnvironmentVariable('CLAUDE_RC_WORKDIR', 'C:\path\to\inventory', 'User')
   ```

3. 新しく開いたターミナルで、タスクを登録して、すぐに起動する。
   タスクにはフォルダの場所がそのまま書き込まれるので、環境変数を変えたら登録し直す

   ```powershell
   pwsh -File C:\path\to\inventory\scripts\windows\register-claude-remote-control.ps1
   Start-ScheduledTask -TaskName 'Claude Remote Control (inv)'
   ```

4. タスクバーの「Claude Remote Control - C:\path\to\inventory」のウィンドウを開き、`Enable Remote Control? (y/n)` に `y` と Enter で答える。
   **答えるまでサーバーに登録されず、スマホに出てこない**（アプリには「`claude remote-control` を実行して」と表示される）。
   ウィンドウは最小化で起動するため、この確認が出ていることに気づきにくい。
   答えは `~/.claude.json` に保存される（`remoteDialogSeen`）ので、聞かれるのは最初の 1 回だけ（2026-11-11 に回答済み）
5. ウィンドウに `✔ Connected · inventory · main` と出ればつながっている。
   スマホの Claude アプリの Code に、`<据え置き PC の名前>-...` という名前のセッションが出る

ほかのフォルダでも待ち受けたいときは、フォルダごとにタスクを登録する（1 フォルダにつき 1 プロセス）。
初めてのフォルダは、先に一度 `claude` を起動して「信頼する」を選んでおく。

```powershell
pwsh -File C:\path\to\inventory\scripts\windows\register-claude-remote-control.ps1 -WorkDir C:\path\to\other-repo -TaskName 'Claude Remote Control (other-repo)'
```

> 親フォルダで待ち受ければ全リポジトリを 1 つで扱えるが、そのセッションでは各リポジトリの `.claude` の設定（isucon2026 のガードなど）や、`C:\path\to\inventory` のメモリが読み込まれない。
> そのため、リポジトリごとに待ち受けている。

止める・確認する:

```powershell
Get-ScheduledTask -TaskName 'Claude Remote Control (inv)'        # State が Running なら動いている
pwsh -File C:\path\to\inventory\scripts\windows\start-claude-remote-control.ps1 -Stop   # 止める（全フォルダ分。次のサインインでまた起動する）
Start-ScheduledTask -TaskName 'Claude Remote Control (inv)'      # もう一度起動する
pwsh -File C:\path\to\inventory\scripts\windows\register-claude-remote-control.ps1 -Unregister   # 自動起動をやめる
Get-Content "$env:LOCALAPPDATA\ClaudeRemoteControl\launcher.log" -Tail 20
```

補足:

- スマホから始めたセッションの権限確認（ファイル編集やコマンド実行の許可）は、スマホのアプリに出る。
  まとめて許可したいときは、`start-claude-remote-control.ps1` の `claude remote-control` に `--permission-mode acceptEdits` などを付ける
- サインインしていないと動かない。
  再起動のあとは、下の「6.」の自動サインインでサインインし、その 30 秒後に起動する
- 止まってしまったときは、RDP で入ってタスクを起動し直す
- `Stop-ScheduledTask` は使わない。
  タスクが起動したウィンドウ（conhost）だけが閉じて、中の claude が動いたまま取り残される（2026-11-11 に実際に起きた）。
  取り残されたものは、次に起動したときに自動で止める
- Claude デスクトップアプリは自動で更新され、そのときに再起動する。
  デスクトップアプリのセッションは、再起動の間だけ Remote Control が切れて、起動後につながり直す。
  `claude remote-control` の待ち受けは別のプロセスなので影響を受けない

#### PC が再起動したときのセッション

再起動すると、PC で動いていた Claude のセッションはすべて止まる（会話の記録は PC に残る）。

- **`claude remote-control` のセッション**：待ち受けが止まってから**約 4 時間以内**に待ち受けを起動し直すと、止まる前のセッションがすべて戻ってくる（`claude remote-control` の仕様）。
  待ち受けはサインインの 30 秒後に自動で起動するので、4 時間以内にサインインすれば何もしなくてよい。
  4 時間を過ぎると戻らず、新しいセッションだけになる
- **4 時間を過ぎたセッション**：会話の記録は PC に残っているので、`resume-claude-session.ps1` で開き直す（下の「止まったセッションを開き直す」）。
  待ち受けで始めたセッションは、`<据え置き PC の名前>-...` とは別の新しいセッションとしてアプリに出る
- **デスクトップアプリのセッション**：アプリを起動してセッションを開き直すと、同じ claude.ai のセッションにつながり直す。
  PC の前にいないときは、`resume-claude-session.ps1` でも同じセッションに戻せる。
  アプリのスタートアップはオフ（2026-12-09 に確認）なので、自動でサインインしてもアプリは起動しない（「あとでやること」を参照）
- **ターミナルの claude**：待ち受けとは別のプロセスなので、待ち受けが戻っても戻らない。
  下の「動いていたセッションを自動で開き直す」のタスクが開き直す（`resume-claude-session.ps1` で開き直したものを含む）

#### 止まったセッションを開き直す

スマホの Claude アプリから、待ち受けで動いている別のセッション（または RDP）に頼んで実行してもらう。

```powershell
# 最近の会話の記録（更新日時・ID・フォルダ・最初の依頼）
pwsh -File C:\path\to\inventory\scripts\windows\resume-claude-session.ps1 -List

# ID を指定して開き直す。名前はアプリに出るセッション名
pwsh -File C:\path\to\inventory\scripts\windows\resume-claude-session.ps1 -SessionId <ID> -Name 'G2 Watch リモコン（再開）'
```

- `claude --resume <ID> --remote-control <名前>` を、記録に残っている作業フォルダで、タスク スケジューラ経由で最小化したウィンドウで起動する。
  Claude のセッションの中から直接起動すると、そのセッションが終わるときに一緒に止まることがある（ジョブ オブジェクトに入っている）ため
- `claude remote-control --session-id <ID>` で元のセッションにつなぎ直す方法もあるが、同じフォルダで待ち受けが動いていると「already served」で断られるので使っていない
- Claude は前の会話を読み込んだ状態で始まる。
  会話の記録に Remote Control のセッション（`bridge-session` の行）があれば、アプリの元のセッションに戻る
- 元のセッションに戻るときは URL も同じで、新しいセッションは増えない（2026-12-11・12-14 に 7 件で確認）。
  記録にない古い会話は新しいセッションとして出て、前のメッセージは表示されない
- 閉じるときは、タスクバーの「Claude Resume - ...」のウィンドウを閉じる

**起動時の確認で止まる**（2026-12-09 に実際に起きた）。
ウィンドウに確認が出ると、答えるまでスマホから使えない。
アプリにはセッションが出るので、つながったように見える。
スクリプトは起動後に画面を読み、次のように答える。

- **Resume this conversation?**
  - 出るとき: しばらく使っていない大きな会話（例: 2 日、798k トークン）。
    続けると 5 時間ごとの利用上限の何 % を使うかが出る（例: 約 15%）
  - 答え方: Resume（初期値）。
    使う割合はスクリプトが表示する
- **Claude in Chrome extension detected**
  - 出るとき: Chrome に拡張機能が入っていて、まだ答えていないとき
  - 答え方: `--no-chrome` を付けて出ないようにしている。
    出たら初期値（使わない）で答える

実際に開き直したセッション（2026-12-09）:

| セッション | 止まっていた期間 | 大きさ | 続けると使う上限の割合 |
|---|---|---|---|
| G2 Watch リモコン | 12 時間 | 738.5k トークン | 約 14% |
| AI 時代のテスト | 2 日 8 時間 | 798.4k トークン | 約 15% |
| SPA のトークンの持ち方 | 10 日 16 時間 | 498.8k トークン | 約 9% |
| レシピのメモ帳 | 15 日 5 時間 | 532.5k トークン | 約 10% |
| デスクトップアプリの 3 件（横断確認・Gemini・筋トレメモ） | — | 確認は出なかった | — |

実際の記録:

- **2026-11-12 2:29**
  - 何が起きたか: Windows Update の再起動。
    起動の約 20 秒後にサインインしていた（夜中なので、更新後の自動サインインと思われる）。
    待ち受けは 2:30 に起動
  - セッション: 4 時間以内なので戻る条件を満たしていた
- **2026-11-14 3:29、3:30**
  - 何が起きたか: Windows Update の再起動が 2 回続いた（2 回目は更新の仕上げ）。
    2 回目のあとは自動でサインインせず、19:40 にサインインするまで約 16 時間止まっていた
  - セッション: 4 時間を過ぎたので戻らなかった
- **2026-11-21 2:30、2:32**
  - 何が起きたか: Windows Update の再起動が 2 回続いた。
    自動でサインインせず、11/22 0:06 にサインインするまで約 22 時間止まっていた
  - セッション: 4 時間を過ぎたので戻らなかった
- **2026-12-09 5:00、5:02**
  - 何が起きたか: Windows Update（12 月のセキュリティ更新 KB5135566）の再起動が 2 回続いた。
    自動でサインインせず、9:45 に RDP で入るまで約 4 時間 45 分止まっていた
  - セッション: 4 時間を過ぎたので戻らなかった
- **2026-12-10 19:06**
  - 何が起きたか: CLI のサインインが切れた（前日に「12/10 までに切れる」と警告が出ていた）。
    開き直したセッションは「OAuth token unavailable」で切れ、送っても動かなくなった。
    12/11 12:18 の更新の再起動のあとは、待ち受けが exit code 1 で 30 秒ごとに落ち続けた
  - セッション: `claude auth login` のあと、開き直して戻した
- **2026-12-13 2:30**
  - 何が起きたか: Windows Update（KB5143899）の再起動。
    自動サインインが未設定で、12/14 22:12 にサインインするまで約 44 時間止まっていた
  - セッション: 開き直して戻した。
    このあと自動サインインを設定した

更新のあとの自動サインイン（Windows の「更新後にサインイン情報を使って自動で設定を完了する」と思われる）は、11/12 の 1 回しか働かなかった。
理由は分かっていない。
確実に戻るよう、下の「6.」で再起動のたびに自動でサインインするようにした（2026-12-09 に決め、12-14 に設定）。

「セッションが切れた」ときは、まず次の 2 つを見る。

```powershell
# loggedIn が false なら、CLI のサインインが切れている。
# claude auth login でサインインし直す（ブラウザーで本人が行う）
claude auth status
# 「起動:」と「終了: exit code 1」が 30 秒ごとに並ぶなら、待ち受けが起動できていない
Get-Content "$env:LOCALAPPDATA\ClaudeRemoteControl\launcher.log" -Tail 10
```

待ち受けは、プロセスとサーバーとの接続しか見ていない。
サインインが切れても、接続が残っている間は気づかない。

#### 動いていたセッションを自動で開き直す

再起動の前に動いていたターミナルのセッションを、サインインしたときに開き直す（2026-12-14）。
タスク「Keep Claude sessions」が、サインインしたときと 5 分ごとに `keep-claude-sessions.ps1` を動かす。
どちらも、サインインしている間だけ動く。

```mermaid
flowchart TD
  every["5 分ごと"] --> rec["動いているセッションを<br/>sessions.json に記録"]
  boot["再起動 → サインイン"] --> check{"記録は前の起動のもの？"}
  check -->|"はい"| net["api.anthropic.com に<br/>つながるまで待つ"]
  net --> resume["記録にあって動いていないものを<br/>開き直す"]
  resume --> rec
  check -->|"いいえ"| rec
```

- **記録するもの**: ターミナルの対話型の claude だけ。
  claude がプロセスごとに書く `~/.claude/sessions/<PID>.json` から読む
- **記録しないもの**: デスクトップアプリと、待ち受けが開いたセッション。
  上の「PC が再起動したときのセッション」のとおり、別の方法で戻る
- **作業の途中だったもの**: 開き直すが、続きは自動では始めない。
  ログに「作業の途中だった」と残るので、アプリから「続けて」と送る
- **戻したくないもの**: 再起動の前に閉じておく（「Claude Resume - ...」のウィンドウ）。
  閉じてから 5 分以内だと記録に残っていて、戻ることがある
- **失敗したとき**: 5 分後にもう一度試し、3 回でやめる。
  結果は `launcher.log` に「開き直し:」で残る

タスクは、`%LOCALAPPDATA%\ClaudeRemoteControl\scripts` にコピーしたスクリプトを動かす。
リポジトリのフォルダは複数のセッションで共有していて、ブランチが切り替わることがあるため。
スクリプトを直したら、登録をもう一度実行してコピーし直す。

```powershell
Set-Location C:\path\to\inventory\scripts\windows
# 登録（管理者権限は不要）。いま動いているセッションをすぐ記録する
pwsh -File .\register-keep-claude-sessions.ps1
# 動いているセッションと、開き直す予定を表示する（開き直さない）
pwsh -File "$env:LOCALAPPDATA\ClaudeRemoteControl\scripts\keep-claude-sessions.ps1" -DryRun
# 削除
pwsh -File .\register-keep-claude-sessions.ps1 -Unregister
```

試したこと（2026-12-14）:

- 前の起動の記録を作って動かすと、動いていないものだけを約 10 秒で開き直した。
  元のセッションに同じ URL で戻り、動いているものは飛ばした
- 同じ起動の中でもう一度動かしても、開き直さなかった。
  閉じたセッションは記録から消え、戻らなかった
- サインインのトリガーに繰り返しを付けると、次にサインインするまで繰り返しが始まらなかった。
  サインインのトリガーと、5 分ごとの時刻のトリガーを別々に置いた
- 起動時刻を日時の文字列で記録すると、`ConvertFrom-Json` が `DateTime` に変えてしまう。
  毎回「再起動のあと初めて」と判定したので、数字だけの `bootId` で比べるようにした

#### スマホへの通知

Remote Control につながっているセッションは、スマホの Claude アプリに通知を送れる（デスクトップアプリのセッションからも届くことを確認済み、2026-11-11）。
`~/.claude/settings.json` で次の 2 つをオンにしてある（`/config` の表示名はかっこ内）。

- `inputNeededNotifEnabled`（Push when actions required）: コマンドの実行許可を求められたとき、Claude から質問されたとき
- `agentPushNotifEnabled`（Push when Claude decides）: 長い作業が終わったときなど、Claude が知らせるべきと判断したとき

- 「回答が終わるたびに通知」という設定はない。
  確実に欲しいときはプロンプトに「終わったら通知して」と書く
- PC でそのセッションを操作している間は送られない
- スマホ側では、Claude アプリの通知を許可し、「設定 → アプリ → Claude → アプリのバッテリー使用量」を「制限なし」にしておく（電池の最適化で通知が遅れるため）
- `/config` に「No mobile registered」と出たら、スマホで Claude アプリを一度開く

### 6. 再起動のあと自動でサインインする

Windows Update は更新を入れたあと、アクティブ時間（今は 8 時〜2 時）の外で自動で再起動する。
サインインしないと待ち受けが起動せず、4 時間を過ぎるとセッションが戻らなくなるので、再起動のたびに自動でサインインし、すぐ画面をロックするようにした（2026-12-09）。

```mermaid
flowchart LR
  boot["再起動"] --> auto["自動サインイン<br/>（netplwiz で設定）"]
  auto -->|"すぐ"| lock["Lock after autologon<br/>画面をロック"]
  auto -->|"30 秒後"| rc["Claude Remote Control (inv)<br/>待ち受けを起動"]
  rc --> back["止まる前のセッションが戻る<br/>（止まってから 4 時間以内）"]
  auto -->|"すぐ"| keep["Keep Claude sessions<br/>ターミナルのセッションを開き直す"]
```

- **自動でサインインする（採用）**
  - 再起動のあと: 停電を含め、どの再起動でも 1 分ほどで待ち受けが戻る
  - 引き換えになること: Microsoft アカウントのパスワードが PC の中（LSA シークレット）に暗号化して保存される。
    管理者権限があれば取り出せる
- **サインイン中は自動で再起動しない（不採用。下の「検討した別案」）**
  - 再起動のあと: 再起動の回数が減る
  - 引き換えになること: 更新を反映するには自分で再起動が要る。
    停電などの再起動では今までどおり止まる

どちらの案でも、再起動の瞬間に進んでいた作業（ターン）は途中で切れる。
戻ったセッションで、もう一度頼み直す。

手順:

1. ロックするタスクを登録する（管理者権限は不要）。
   **自動サインインより先に登録しておく**

   ```powershell
   pwsh -File C:\path\to\inventory\scripts\windows\register-lock-after-autologon.ps1
   pwsh -File C:\path\to\inventory\scripts\windows\lock-after-autologon.ps1 -DryRun   # 判定だけ確かめる。RDP の中なら「ロックしない」と出る
   ```

2. `Win + R` → `netplwiz` を開き、「ユーザーがこのコンピューターを使うには、ユーザー名とパスワードの入力が必要」のチェックを外して「OK」。
   チェックボックスが出ないときは、「Microsoft アカウント用に Windows Hello サインインのみを許可する」がオンに戻っている（上の「4.」の 3 でオフにしたもの）
3. 「自動サインイン」の画面で、ユーザー名に **Microsoft アカウントのメールアドレス（`@` 以降も）**、パスワードに Microsoft アカウントのパスワードを入れる。
   それで自動サインインしないときは、コマンド プロンプトの `set username` で出る名前を入れる
4. 下の確認コマンドで設定を確かめてから、再起動して確かめる

ロックの判定（`lock-after-autologon.ps1`）:

- 本体の画面（コンソール）のセッションで、Windows が起動してから 10 分以内のサインインだけロックする
- RDP で入ったとき、あとで本体の前でサインインし直したときはロックしない
- 結果は待ち受けと同じ `launcher.log` に「ロック:」「ロックしない:」で残る

確認コマンド（PowerShell）:

```powershell
# AutoAdminLogon が 1 なら自動サインインが有効。DefaultPassword が空なら、パスワードはレジストリに平文で置かれていない
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon' |
  Select-Object AutoAdminLogon, DefaultUserName, DefaultDomainName, DefaultPassword

# 再起動のあと：SESSIONNAME が console の行があり、ログの「ロック:」のあとに「起動:」が並んでいればよい
query user
Get-Content "$env:LOCALAPPDATA\ClaudeRemoteControl\launcher.log" -Tail 5
```

注意:

- サインインしてから画面がロックされるまでの間は、本体の画面が開いたままになる。
  2026-12-14 に確かめたときは、起動の 20 秒後にサインインし、その 22 秒後にロックされた
- 蓋を閉じて家に置いているので、この間が開いているのは許容している
- BitLocker は起動のときに TPM で自動で解錠される。
  そのため盗まれたときに守るのは、自動サインインがなくてもサインイン画面（自動サインインではロック画面）になる
- 保存されるのは Microsoft アカウントのパスワードなので、Microsoft アカウントの 2 段階認証をオンにしておく
- Microsoft アカウントのパスワードを変えたら、netplwiz でもう一度設定する。
  古いパスワードのままだと自動サインインに失敗する
- 元に戻すとき: netplwiz でチェックを付け直し、`register-lock-after-autologon.ps1` を `-Unregister` を付けて実行する

#### 検討した別案: サインイン中は自動で再起動しない

再起動そのものを減らす案。
2026-12-09 に、自動サインインだけにすることにして採用しなかった。
入れる場合は「ターミナル (管理者)」で次を実行する（Microsoft の「Manage device restarts after updates」にある組み合わせ）。

```powershell
$au = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU'
if (-not (Test-Path $au)) { New-Item -Path $au -Force | Out-Null }
# 4: 更新は自動でダウンロードし、予定の時刻に入れる（再起動の制御にはこの値が必要）
Set-ItemProperty -Path $au -Name AUOptions -Value 4 -Type DWord
# 1: サインインしているユーザーがいるときは、更新を入れても自動で再起動しない
Set-ItemProperty -Path $au -Name NoAutoRebootWithLoggedOnUsers -Value 1 -Type DWord
```

- 再起動は自分でするまで行われない。
  セキュリティ更新は再起動するまで効かない
- RDP を切断したままにすると、サインインしていない扱いになって再起動されることがある
- Microsoft の文書には、この設定は説明どおりに動かないことがあると書かれている
- 元に戻すとき:

  ```powershell
  Remove-ItemProperty -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU' -Name AUOptions, NoAutoRebootWithLoggedOnUsers
  ```

## 接続する側の設定

1. 各端末に Tailscale を入れ、**据え置き PC と同じアカウント**でログインする
2. スマホは、使うときに Tailscale アプリで VPN をオンにする（常時オンにしたければ Android の「常時接続 VPN」を使う）
3. 接続する側の Windows は Home のままでよい（Pro が必要なのは接続される側だけ）

## 各端末からの接続方法

| やりたいこと | ノート PC から | スマホから |
|---|---|---|
| Claude のセッションを続ける | Claude アプリ / claude.ai/code | Claude アプリ |
| Claude の新しいセッションを始める（`C:\path\to\inventory`） | Claude アプリ / claude.ai/code | Claude アプリ |
| PC の画面を操作する | リモート デスクトップ接続 / Windows App | Windows App |

スマホで Claude を使うだけなら、リモートデスクトップより Claude アプリ（Remote Control）のほうがずっと操作しやすい。

### ノート PC（Surface）から

1. Tailscale がつながっていることを確認する
2. `Win + R` → `mstsc` で「リモート デスクトップ接続」を開く
3. コンピューターに `<据え置き PC の名前>` と入れて「接続」
4. ユーザー名は `MicrosoftAccount\<Microsoft アカウントのメールアドレス>`、パスワードは Microsoft アカウントのパスワード
5. 初回は「リモート コンピューターの ID を識別できません」と出る。
   自己署名の証明書のためで、Tailscale 経由なら「このコンピューターへの接続について今後確認しない」にチェックして「はい」でよい

Microsoft Store の「Windows App」を使っても同じように接続できる。

### スマホ（Pixel）から

1. Tailscale アプリで VPN をオンにする
2. Google Play で Microsoft の「Windows App」を入れる
3. 「+」→「PC を追加」で、PC 名に `<据え置き PC の名前>`、ユーザー アカウントに Microsoft アカウントのメールアドレスとパスワードを登録する
4. 追加した PC をタップして接続する（初回の証明書の確認は「接続」でよい）

スマホでは、タッチ操作とマウス ポインター操作を画面上部のバーで切り替えられる。
長文を打つなら Bluetooth キーボードがあると快適。

### 使うときの注意

- **作業を終えるときは、ウィンドウを閉じる（切断する）だけにする。**
  「サインアウト」すると、Claude を含むアプリがすべて閉じてしまう
- RDP で接続している間、据え置き PC 側の画面はロックされる。
  戻ったら普通にサインインすれば、同じ画面の続きから使える
- 同時に使えるのは 1 つの接続だけ。
  スマホからつなぐと、Surface の接続は切れる（画面はそのまま引き継がれる）

## リモートデスクトップ方式の比較

Windows 11 Home は標準のリモートデスクトップ（RDP）で接続される側になれないため、次の中から選んだ（2026-11 時点の情報）。

**結論: Windows 11 Pro + RDP にした。**
長く開発機として使ううえで、操作性、モニターなしで動くこと、安全性のどれも一番だったため。

- Microsoft Store のアップグレード（約 1.4 万円）は**この PC 専用で、次の PC には引き継げない**。
  この PC を使う間の利用料と考える
- 次の PC は、買うときに Pro のモデルを選ぶ（BTO なら約 9 千〜1 万円の追加が相場）
- 次の PC にも同じライセンスを移したい場合だけ、パッケージ版（約 2.2 万円〜、一度に 1 台まで移せる）を選ぶ
- 接続する側（Surface など）は Home のままでよい

- **費用**
  - Windows 11 Pro + RDP: Pro へのアップグレード 約 1.4 万円（買い切り）
  - RustDesk: 無料（オープンソース）
  - Chrome リモート デスクトップ: 無料
  - Parsec: 個人利用は無料
- **ノート PC からの操作性**
  - Windows 11 Pro + RDP: ◎ 接続側の画面サイズに合わせて表示、日本語入力も PC 側でそのまま
  - RustDesk: ○
  - Chrome リモート デスクトップ: ○
  - Parsec: ◎ とても滑らか
- **スマホからの操作性**
  - Windows 11 Pro + RDP: △ 解像度が固定の選択肢のみ、文字が小さいという報告あり
  - RustDesk: ○ Ctrl / Alt / Shift / Win などの特殊キー表示あり
  - Chrome リモート デスクトップ: △ アプリが Web 版になり不安定との評価
  - Parsec: × Android 版は公式に「実験的」
- **モニターなしで使えるか**
  - Windows 11 Pro + RDP: ◎ 不要（専用の画面を作る）
  - RustDesk: △ ダミープラグか仮想ディスプレイが要る
  - Chrome リモート デスクトップ: △ 同左
  - Parsec: ○ 無料の仮想ディスプレイ機能あり
- **安全性**
  - Windows 11 Pro + RDP: ◎ Tailscale の中だけで完結、外部サーバーを使わない
  - RustDesk: ○ Tailscale 経由で直接接続できる。
    初期設定では公開 ID サーバーにも登録されるので強いパスワードが必須
  - Chrome リモート デスクトップ: ○ Google アカウント + PIN。
    Google のサーバーを経由
  - Parsec: ○ Parsec アカウント。
    Parsec のサーバーで仲介

メモ:

- 画面をそのまま映す方式（RustDesk / Chrome / Parsec）は、蓋を閉じてモニターも外すと映す画面がなくなり、真っ黒になることがある。
  HDMI ダミープラグ（千円前後）を挿せば解決する

## あとでやること

- [x] Windows 11 Pro にアップグレードする
- [x] RDP を有効にし、Tailscale 経由だけで接続できるようにする
- [ ] Surface とスマホから RDP で接続できるか確かめる
- [ ] Tailscale 管理画面の Machines で `<据え置き PC の名前>` の「…」→ **Disable key expiry**（初期設定では約 180 日でログインし直しが必要になり、外から接続できなくなるため）
- [ ] 「設定 → アプリ → スタートアップ」で Claude をオンにする（再起動後に自動で起動させる。2026-12-09 時点でオフ）
- [x] `claude remote-control` をサインイン時に自動で起動するタスクを登録する（2026-11-11）
- [x] `claude auth login` で CLI にサインインする（2026-11-11）
- [x] スマホの Claude アプリに、待ち受けのセッション（`<据え置き PC の名前>-...`）が出ることを確かめる（2026-11-11）
- [x] PC を再起動し、サインイン後に待ち受けが自動で起動してつながるか確かめる（2026-11-12、11-14 の Windows Update の再起動で確認）
- [x] 「更新後にサインイン情報を使って自動で設定を完了する」に頼るのをやめ、上の「6.」の自動サインインにする（11/12 の 1 回しか働かなかったため。2026-12-09）
- [x] 「設定 → Windows Update → 詳細オプション」でアクティブ時間を設定する（8 時〜2 時。2026-11-14 に確認）
- [x] 再起動の直後に画面をロックするタスク「Lock after autologon」を登録する（2026-12-09）
- [x] netplwiz で自動サインインを設定する（上の「6.」。2026-12-14）
- [x] 再起動して、自動でサインインしてロックされ、待ち受けが戻るか確かめる（2026-12-14）
- [x] 再起動の前に動いていたターミナルのセッションを、サインインしたときに開き直すタスク「Keep Claude sessions」を登録する（2026-12-14）
- [ ] 次の Windows Update の再起動のあと、「Keep Claude sessions」がセッションを開き直したか `launcher.log` で確かめる

## うまくつながらないとき

- **管理画面で据え置き PC が offline**: PC の電源アダプターが抜けてスリープしていないか。
  蓋を開けるか電源ボタンで復帰する
- **スマホから届かない**: スマホの Tailscale アプリで VPN がオンになっているか
- **RDP で「ユーザー名またはパスワードが正しくありません」**: 据え置き PC で一度パスワードでサインインしたか。
  ユーザー名に `MicrosoftAccount\` を付けているか。
  「Windows Hello サインインのみ」がオンに戻っていないか
- **RDP で「リモート コンピューターに接続できません」**: 接続する側の Tailscale がつながっているか。
  PC 名の代わりに Tailscale の IP アドレス（`tailscale status` で確認）でも試す
- **再起動後に Claude が動いていない**: `query user` に console の行があるか（自動でサインインしたか）。
  なければ netplwiz の設定を見る（パスワードを変えたあとは設定し直しが要る）。
  デスクトップアプリは、スタートアップがオフだと自動では起動しない
- **再起動のあと、スマホで前のセッションを続けられない**: 待ち受けが止まってから 4 時間を過ぎている。
  `resume-claude-session.ps1` で開き直す（「止まったセッションを開き直す」を参照）
- **開き直したセッションに送っても動かない**: PC のウィンドウで確認が出たまま止まっている（「止まったセッションを開き直す」の表）。
  RDP でタスクバーの「Claude Resume - ...」を開いて答える
- **CLI で「this sign-in can end at any time from now until ...」と出る**: CLI のサインインに期限が近い（2026-12-09 に「12-10 まで」と出た）。
  切れると待ち受けも動かなくなる。
  期限の前に `claude auth login` でサインインし直す。
  無人で動かす用途には `claude setup-token` を使うよう案内される
- **スマホのアプリにフォルダが出ない**: `Get-ScheduledTask -TaskName 'Claude Remote Control (inv)'` が Running か。
  `launcher.log` に終了や「接続が 5 分ない」が並んでいたら、最小化されたウィンドウを開いて見る。
  未サインインなら `claude auth login`、`Enable Remote Control? (y/n)` が出ていたら `y` と Enter
- **スマホで Remote Control が切れた**: デスクトップアプリのセッションなら、アプリの自動更新による再起動の可能性が高い（アプリが起動し直せばつながり直す）。
  `claude remote-control` の待ち受けなら、5 分以内に自動で起動し直す（つながっている間は、サーバーへの接続が常に 1 本残るので、それがなくなったら切れたとみなしている）。
  `launcher.log` に「接続が 5 分ない」と出ていれば、それが働いた記録。
  何度も並んでいたら、ウィンドウを開いて確認やエラーが出ていないか見る
- **半年ほどたって急につながらない**: key expiry が切れている。
  管理画面で再認証し、Disable key expiry にする

## 参考

- [Access remote desktops using Windows RDP（Tailscale 公式）](https://tailscale.com/docs/solutions/access-remote-desktops-using-windows-rdp)
- [Access remote desktops using RustDesk（Tailscale 公式）](https://tailscale.com/kb/1599/rustdesk)
- [Upgrade Windows Home to Windows Pro（Microsoft サポート）](https://support.microsoft.com/kb/12384)
- [Running Parsec On A Headless Gaming PC Or A Server（Parsec 公式）](https://support.parsec.app/hc/en-us/articles/32381854731156-Running-Parsec-On-A-Headless-Gaming-PC-Or-A-Server)
- [RustDesk「Connected, waiting for image」のトラブルシューティング（RustDesk 公式ブログ）](https://rustdesk.com/blog/rustdesk-connected-waiting-for-image)
