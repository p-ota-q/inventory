import { useState } from 'react'
import { RESERVATIONS, SLOT } from './data.js'
import { useWaitlist } from './useWaitlist.js'

// 案A：待ち客を表で並べ、行ごとに「呼び出す」
// 案B：右側に「次の人を呼ぶ」ボタン1つと、順番のカード
const VARIANT = 'A'

const STATUS = {
  来店済: 'ok', 確定: 'info', キャンセル: 'danger', 返事待ち: 'warn', 入った: 'ok',
}
const Badge = ({ s, children }) => <span className={`badge ${STATUS[s] || 'info'}`}>{children || s}</span>

export default function App() {
  const [tab, setTab] = useState('wait')
  const w = useWaitlist()
  return (
    <div className="app">
      <aside className="side">
        <div className="logo">ヨヤクル</div>
        <div className="shop">ルミエ 渋谷店</div>
        {['当日予約', '予約カレンダー', '待ち客', 'お客さま', 'スタッフ', '設定'].map((n) => (
          <div key={n} className={`nav ${n === '当日予約' ? 'on' : ''}`}>{n}</div>
        ))}
        <div className="variant">試作 {VARIANT === 'A' ? '案A 表から呼ぶ' : '案B 次の人を呼ぶ'}</div>
      </aside>
      <main>
        <header>
          <b>12月26日（土）</b><span className="muted">いま {w.clock}（試作：1秒＝1分）</span>
          <button className="ghost sm" onClick={w.reset}>最初から</button>
        </header>
        <h1>当日予約</h1>
        <div className="tabs">
          <button className={tab === 'list' ? 'tab on' : 'tab'} onClick={() => setTab('list')}>
            予約一覧 <span className="count">{RESERVATIONS.length + (w.filled ? 1 : 0)}</span>
          </button>
          <button className={tab === 'wait' ? 'tab on' : 'tab'} onClick={() => setTab('wait')}>
            待ち客 <span className="count warn">{w.queue.length}</span>
          </button>
        </div>
        {tab === 'list' ? <ReservationTable filled={w.filled} /> : <WaitPanel w={w} />}
      </main>
    </div>
  )
}

function ReservationTable({ filled }) {
  const rows = RESERVATIONS.map((r) =>
    filled && r.time === SLOT.time ? { ...r, name: filled.name, status: '確定', fromWait: true } : r)
  return (
    <table className="tbl">
      <thead><tr><th>時間</th><th>お名前</th><th>メニュー</th><th>担当</th><th>状態</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.time} className={r.fromWait ? 'hl' : ''}>
            <td>{r.time}</td><td><b>{r.name} さま</b>{r.fromWait && <span className="tag">待ち客から</span>}</td>
            <td>{r.menu}</td><td>{r.staff}</td><td><Badge s={r.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Settings({ w }) {
  return (
    <div className="settings">
      <label>返事の期限
        <select value={w.limitMin} onChange={(e) => w.setLimitMin(+e.target.value)}>
          {[15, 30, 45, 60].map((m) => <option key={m} value={m}>{m}分</option>)}
        </select>
      </label>
      <label>期限が切れたら
        <select value={w.onExpire} onChange={(e) => w.setOnExpire(e.target.value)}>
          <option value="confirm">毎回、店が確かめる</option>
          <option value="auto">自動で次の人へ</option>
        </select>
      </label>
    </div>
  )
}

function SlotAlert() {
  return (
    <div className="alert warn">
      <b>{SLOT.time} の枠が空きました</b>（工藤さま キャンセル 10:12）
    </div>
  )
}

function Calling({ w }) {
  if (w.filled && !w.calling) {
    return <div className="alert ok"><b>{w.filled.name}さまが「行きます」と返事しました。</b>{SLOT.time} の予約に入りました。</div>
  }
  if (w.expired && !w.calling) {
    return (
      <div className="alert warn">
        <b>返事がないまま期限が切れました。</b>
        <button className="primary sm" onClick={() => w.call(w.expired)}>{w.expired.name}さまを呼び出す</button>
      </div>
    )
  }
  if (!w.calling) return null
  const c = w.calling
  return (
    <div className="calling">
      <div><Badge s="返事待ち" /> <b>{c.person.name} さま</b> に {SLOT.time}（{SLOT.menu}）の空きを知らせました</div>
      <div className="row">
        <span>返事の期限 {w.deadline}</span>
        <span className={`timer ${c.left <= 5 ? 'low' : ''}`}>のこり {c.left}分</span>
      </div>
      <div className="row">
        <button className="ghost" onClick={w.stop}>呼び出しをやめる</button>
        <span className="muted">お客さまの返事を試す：</span>
        <button className="primary sm" onClick={() => w.reply(true)}>行きます</button>
        <button className="ghost sm" onClick={() => w.reply(false)}>今回はやめます</button>
      </div>
    </div>
  )
}

function Log({ w }) {
  return (
    <div className="log">
      <div className="h">通知ログ（きょう）</div>
      {w.log.map((l, i) => <div key={i} className={l.bad ? 'bad' : ''}>{l.t}　{l.text}</div>)}
    </div>
  )
}

function WaitPanel({ w }) {
  return VARIANT === 'A' ? <WaitA w={w} /> : <WaitB w={w} />
}

function WaitA({ w }) {
  const first = w.queue.find((p) => p.mail === 'ok')
  return (
    <>
      <SlotAlert />
      <Settings w={w} />
      <Calling w={w} />
      <table className="tbl">
        <thead><tr><th>順番</th><th>お名前</th><th>希望</th><th>登録</th><th>連絡先</th><th></th></tr></thead>
        <tbody>
          {w.queue.map((p, i) => (
            <tr key={p.id}>
              <td className="num">{i + 1}</td><td><b>{p.name} さま</b></td><td>{p.wish}</td><td>{p.registered}</td>
              <td className={p.mail === 'ok' ? '' : 'bad'}>{p.mail === 'ok' ? 'メール' : 'メール（届かない）'}</td>
              <td>
                <button className={p === first ? 'primary sm' : 'ghost sm'} disabled={!!w.calling}
                  onClick={() => w.call(p)}>呼び出す</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Log w={w} />
    </>
  )
}

function WaitB({ w }) {
  const next = w.queue.find((p) => p.mail === 'ok')
  return (
    <div className="split">
      <div>
        <SlotAlert />
        <div className="cards">
          {w.queue.map((p, i) => (
            <div key={p.id} className={`card ${w.calling?.person.id === p.id ? 'active' : ''} ${p.mail !== 'ok' ? 'dim' : ''}`}>
              <div className="no">{i + 1}</div>
              <div>
                <b>{p.name} さま</b><div className="muted">{p.wish}</div>
                {p.mail !== 'ok' && <div className="bad">メールが届かない → 電話で確認</div>}
              </div>
            </div>
          ))}
        </div>
        <Log w={w} />
      </div>
      <div className="right">
        <div className="big">
          <div className="muted">{SLOT.time}（{SLOT.menu}）の空き</div>
          {w.calling ? <Calling w={w} /> : (
            <>
              <Calling w={w} />
              {next && !w.filled && (
                <button className="primary lg" onClick={() => w.call(next)}>次の人を呼ぶ（{next.name}さま）</button>
              )}
            </>
          )}
        </div>
        <Settings w={w} />
      </div>
    </div>
  )
}
