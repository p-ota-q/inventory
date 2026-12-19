// 端末の合言葉を 1 つ作り、サーバーの DEVICE_TOKENS に足す行を出す。
// 合言葉はここで 1 回だけ表示する。サーバーにはハッシュだけを置く。
//
//   npm run new-token -- pixel9a
import { createHash, randomBytes } from 'node:crypto';

const label = process.argv[2] ?? 'device';
if (!/^[a-z0-9-]{1,32}$/.test(label)) {
  console.error('名前は英小文字・数字・ハイフンで 32 字まで');
  process.exit(1);
}
const token = randomBytes(24).toString('base64url');
const hash = createHash('sha256').update(token, 'utf8').digest('hex');

console.log(`G2 のアプリに入れる合言葉: ${token}`);
console.log(`DEVICE_TOKENS に足す値:     ${label}:${hash}`);
