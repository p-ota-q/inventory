// 架空のデータ（ルミエ 渋谷店 12/26）
export const RESERVATIONS = [
  { time: '10:00', name: '青山', menu: 'カット', staff: '野口', status: '来店済' },
  { time: '10:30', name: '伊東', menu: 'カラー', staff: '佐野', status: '来店済' },
  { time: '11:00', name: '宇野', menu: 'カット＋トリートメント', staff: '野口', status: '確定' },
  { time: '11:30', name: '遠藤', menu: 'パーマ', staff: '木村', status: '確定' },
  { time: '13:00', name: '加納', menu: 'カット', staff: '佐野', status: '確定' },
  { time: '13:30', name: '菊池', menu: 'カラー', staff: '野口', status: '確定' },
  { time: '14:00', name: '工藤', menu: 'カット', staff: '佐野', status: 'キャンセル' },
  { time: '15:00', name: '久保', menu: 'ヘッドスパ', staff: '木村', status: '確定' },
]
export const WAITLIST = [
  { id: 1, name: '青木', wish: '14:00〜16:00／カット', registered: '12/24 18:20', mail: 'ok' },
  { id: 2, name: '石田', wish: '13:00〜15:00／カラー', registered: '12/25 09:05', mail: 'ok' },
  { id: 3, name: '上野', wish: 'いつでも／カット', registered: '12/25 21:40', mail: 'ok' },
  { id: 4, name: '江口', wish: '15:00以降／ヘッドスパ', registered: '12/26 08:30', mail: 'bounce' },
]
export const SLOT = { time: '14:00', menu: 'カット' }
