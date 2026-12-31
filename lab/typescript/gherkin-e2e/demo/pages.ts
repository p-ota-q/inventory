// 画面の HTML。値は必ず escapeHtml を通す。

export const KINDS = ['仕事', '私用', '学び'] as const;
export type Schedule = { id: string; title: string; date: string; start: string; end: string; kind: string };

export const topPage = '<p><a href="/signup">会員登録</a> <a href="/login">ログイン</a></p>';

export const homePage = (email: string, registered: boolean): string => `${status(registered && '会員登録が終わりました')}
<p>${escapeHtml(email)} でログイン中</p>
<p><a href="/schedules">予定の一覧</a></p>
<form method="post" action="/logout"><button>ログアウト</button></form>`;

export const signupForm = (error?: string): string => `${alert(error)}
<form method="post" action="/signup">
  <label>メールアドレス <input type="email" name="email" required></label>
  <label>パスワード <input type="password" name="password" required></label>
  <label>携帯電話番号 <input type="tel" name="phone" required></label>
  <button>申し込む</button>
</form>`;

export const loginForm = (options: { next?: string; error?: string; reset?: boolean } = {}): string => `
${alert(options.error)}${status(options.reset && 'パスワードを変えました')}
<form method="post" action="/login">
  <input type="hidden" name="next" value="${escapeHtml(options.next ?? '')}">
  <label>メールアドレス <input type="email" name="email" required></label>
  <label>パスワード <input type="password" name="password" required></label>
  <button>ログイン</button>
</form>
<p><a href="/reset">パスワードを忘れた</a></p>`;

export const codeForm = (action: string, error?: string): string => `${alert(error)}
<p>届いた 6 桁の確認コードを入力してください。</p>
<form method="post" action="${action}">
  <label>確認コード <input name="code" inputmode="numeric" autocomplete="one-time-code" required></label>
  ${action === '/reset/code' ? '<label>新しいパスワード <input type="password" name="password" required></label>' : ''}
  <button>確認する</button>
</form>`;

export const resetForm = `
<form method="post" action="/reset">
  <label>メールアドレス <input type="email" name="email" required></label>
  <button>確認コードを送る</button>
</form>`;

export function scheduleList(schedules: Schedule[], message?: string): string {
  const filters = KINDS.map((kind) => `<a href="/schedules?kind=${encodeURIComponent(kind)}">${kind}</a>`);
  const items = schedules.map(
    (s) =>
      `<li><a href="/schedules/${s.id}">${escapeHtml(s.title)}</a>
      ${escapeHtml(`${s.date} ${s.start}〜${s.end} ${s.kind}`)}</li>`,
  );
  return `${status(message)}
<nav aria-label="絞り込み"><a href="/schedules">すべて</a> ${filters.join(' ')}</nav>
${items.length ? `<ul aria-label="予定">${items.join('')}</ul>` : '<p>予定はありません</p>'}
<p><a href="/schedules/new">予定を追加</a></p>`;
}

export function scheduleForm(action: string, values: Partial<Schedule> = {}, error?: string): string {
  const value = (key: keyof Schedule): string => `value="${escapeHtml(values[key] ?? '')}"`;
  const options = KINDS.map((kind) => `<option${kind === values.kind ? ' selected' : ''}>${kind}</option>`);
  return `${alert(error)}
<form method="post" action="${action}">
  <label>件名 <input name="title" ${value('title')} required></label>
  <label>日付 <input type="date" name="date" ${value('date')} required></label>
  <label>開始 <input type="time" name="start" ${value('start')} required></label>
  <label>終了 <input type="time" name="end" ${value('end')} required></label>
  <label>種類 <select name="kind">${options.join('')}</select></label>
  <button>保存する</button>
</form>`;
}

export const deleteForm = (id: string): string =>
  `<form method="post" action="/schedules/${id}/delete"><button>削除する</button></form>`;

const alert = (text?: string): string => (text ? `<p role="alert">${escapeHtml(text)}</p>` : '');
const status = (text?: string | false): string => (text ? `<p role="status">${escapeHtml(text)}</p>` : '');

export const layout = (title: string, body: string): string => `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  body { font-family: sans-serif; max-width: 24rem; margin: 3rem auto; padding: 0 1rem; line-height: 1.7; }
  label, input, select, button { display: block; width: 100%; box-sizing: border-box; font: inherit; }
  label, form + form { margin: 1rem 0; } input, select, button { padding: 0.5rem; } [role='alert'] { color: #b00020; }
</style>
<main><h1>${title}</h1>${body}</main>
</html>`;

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
