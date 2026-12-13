import { useEffect, useState } from 'react'
import { WAITLIST, SLOT } from './data.js'

// 試作なので 1秒 = 1分 として進める
export function useWaitlist() {
  const [queue, setQueue] = useState(WAITLIST)
  const [limitMin, setLimitMin] = useState(30)
  const [onExpire, setOnExpire] = useState('confirm') // 'auto' | 'confirm'
  const [calling, setCalling] = useState(null) // { person, left }
  const [expired, setExpired] = useState(null)
  const [filled, setFilled] = useState(null)
  const [log, setLog] = useState([
    { t: '08:31', text: '江口さま 登録確認メールが届かなかった（アドレス誤り？）', bad: true },
  ])
  const [clock, setClock] = useState(10 * 60 + 12)

  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  const add = (text, bad) => setLog((l) => [{ t: hhmm(clock), text, bad }, ...l])

  useEffect(() => {
    if (!calling) return
    const id = setInterval(() => {
      setClock((c) => c + 1)
      setCalling((c) => (c ? { ...c, left: c.left - 1 } : c))
    }, 1000)
    return () => clearInterval(id)
  }, [calling?.person.id])

  useEffect(() => {
    if (calling && calling.left <= 0) {
      add(`${calling.person.name}さま 返事がないまま期限切れ`, true)
      const next = queue.find((p) => p.id !== calling.person.id && p.mail === 'ok')
      setQueue((q) => q.filter((p) => p.id !== calling.person.id))
      setCalling(null)
      if (onExpire === 'auto' && next) call(next)
      else setExpired(next || null)
    }
  }, [calling?.left])

  function call(person) {
    if (person.mail !== 'ok') {
      add(`${person.name}さま メールが届かないため呼び出せません（電話で確認）`, true)
      return
    }
    setExpired(null)
    setCalling({ person, left: limitMin })
    add(`${person.name}さま に ${SLOT.time}（${SLOT.menu}）の空きを送信 → 届いた`)
  }
  function stop() {
    add(`${calling.person.name}さま への呼び出しをやめた`)
    setCalling(null)
  }
  function reply(yes) {
    const p = calling.person
    setCalling(null)
    if (yes) {
      add(`${p.name}さま「行きます」→ ${SLOT.time} の予約に入った`)
      setQueue((q) => q.filter((x) => x.id !== p.id))
      setFilled(p)
    } else {
      add(`${p.name}さま「今回はやめます」`)
      setQueue((q) => q.filter((x) => x.id !== p.id))
    }
  }
  function reset() {
    setQueue(WAITLIST); setCalling(null); setExpired(null); setFilled(null); setClock(10 * 60 + 12)
    setLog([{ t: '08:31', text: '江口さま 登録確認メールが届かなかった（アドレス誤り？）', bad: true }])
  }
  return { queue, calling, expired, filled, log, limitMin, setLimitMin, onExpire, setOnExpire,
    call, stop, reply, reset, clock: hhmm(clock), deadline: calling ? hhmm(clock + calling.left) : null }
}
