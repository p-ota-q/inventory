// 流れの書き方は lab/typescript/flow-syntax の 1 か所にまとめている（書き方の説明は flow-syntax/docs/format.md）。
// プラグインとして入れると、このフォルダーだけがキャッシュに写されるので、写し（vendor/flow-syntax）から読む。
// 写しは npm run sync-syntax で作り、元と同じかを test/vendor.test.ts で確かめる。
export * from '../vendor/flow-syntax/flow.ts';
