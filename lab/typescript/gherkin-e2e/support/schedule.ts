/** 予定の入力。.feature の表の見出しと、画面のラベルと、同じ言葉を使う */
export type ScheduleInput = { 件名: string; 日付: string; 開始: string; 終了: string; 種類: string };

/** 画面のラベルと、フォームで送る名前 */
export const SCHEDULE_FIELDS = [
  { label: '件名', name: 'title' },
  { label: '日付', name: 'date' },
  { label: '開始', name: 'start' },
  { label: '終了', name: 'end' },
  { label: '種類', name: 'kind' },
] as const satisfies { label: keyof ScheduleInput; name: string }[];

/** 件名だけが大事なシナリオで使う予定 */
export function scheduleNamed(title: string): ScheduleInput {
  return { 件名: title, 日付: '2030-04-01', 開始: '10:00', 終了: '11:00', 種類: '私用' };
}

/** .feature の表の 1 行を、見出しの書き間違いや抜けを見つけながら読む */
export function toSchedule(row: Record<string, string>): ScheduleInput {
  const labels = SCHEDULE_FIELDS.map((field) => field.label);
  const keys = Object.keys(row);
  if (keys.length !== labels.length || !labels.every((label) => keys.includes(label))) {
    throw new Error(`予定の表の見出しは「${labels.join('・')}」にする（いまは「${keys.join('・')}」）`);
  }
  return row as ScheduleInput;
}
