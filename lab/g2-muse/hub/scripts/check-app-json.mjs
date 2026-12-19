// .ehpk を作る前に、つなぎ先（VITE_RELAY_URL）が app.json の network の whitelist に入っているかを確かめる。
// 入っていないと、実機の Even アプリが通信を止める見込み（whitelist の効き方は実機で確かめる）。
import { readFileSync } from 'node:fs';

const relay = process.env.VITE_RELAY_URL;
if (!relay) {
  console.error('VITE_RELAY_URL がありません（例: wss://muse-relay.example.com/v1/talk）');
  process.exit(1);
}
const relayUrl = new URL(relay);
if (relayUrl.protocol !== 'wss:') {
  console.error('VITE_RELAY_URL は wss:// にしてください（声を平文で送らないため）');
  process.exit(1);
}
const origin = `https://${relayUrl.host}`;
const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
const network = app.permissions.find((permission) => permission.name === 'network');
const whitelist = network?.whitelist ?? [];
if (!whitelist.includes(origin)) {
  console.error(`app.json の network の whitelist に ${origin} を入れてください（いま: ${whitelist.join(', ') || 'なし'}）`);
  process.exit(1);
}
if (whitelist.some((entry) => entry.includes('example.com'))) {
  console.error('app.json の whitelist に例のまま（example.com）が残っています');
  process.exit(1);
}
console.log(`OK: ${relay} は whitelist（${origin}）に入っています`);
