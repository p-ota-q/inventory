import { loadConfig } from './config.js';
import { createRelayServer, jsonLogger } from './server.js';

const config = loadConfig();
const server = createRelayServer(config);
server.listen(config.port, () => {
  // キー・合言葉は出さない
  jsonLogger('listening', {
    port: config.port,
    chatModel: config.chatModel,
    asrModel: config.asrModel,
    devices: config.devices.map((device) => device.label),
  });
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close();
    process.exit(0);
  });
}
