// BFF の起動。設定を読み、IdP・Valkey とつないでから、待ち受ける。
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { createOidcClient, type OidcClient } from './auth/oidc.ts';
import { SessionManager } from './auth/session.ts';
import { ValkeyStore } from './auth/valkey.ts';
import { loadConfig } from './config.ts';
import { jsonLogger as log } from './context.ts';

const config = loadConfig();

// IdP が起動しきる前に BFF が起動することがあるので、discovery は少し待って取り直す
async function connectOidc(): Promise<OidcClient> {
  for (let i = 1; ; i++) {
    try {
      return await createOidcClient(config);
    } catch (err) {
      if (i >= 30) throw err;
      log.info('waiting for IdP', { attempt: i, error: String(err) });
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

const store = new ValkeyStore(config.VALKEY_URL);
const app = createApp({
  config: { ...config, ADMIN_ROLE: process.env.ADMIN_ROLE },
  sessions: new SessionManager(
    store,
    config.SESSION_SECRET,
    config.SESSION_IDLE_MINUTES * 60,
    config.SESSION_ABSOLUTE_HOURS * 3600,
  ),
  oidc: await connectOidc(),
  log,
});

const server = serve({ fetch: app.fetch, port: config.PORT }, (info) => {
  log.info('listen', { port: info.port });
});

// SIGTERM で、受け付け中のリクエストを終えてから止まる
for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, () => {
    log.info('shutting down', { signal: sig });
    server.close(async () => {
      await store.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 20_000).unref();
  });
}
