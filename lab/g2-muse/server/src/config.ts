import { parseDeviceTokens, type DeviceToken } from './auth.js';

export interface Config {
  port: number;
  apiKey: string;
  /** Chat Completions などの土台。例: https://api.meta.ai/v1 */
  apiBase: string;
  /** Muse Voice Transcribe の realtime。例: wss://api.meta.ai/v1/asr/realtime */
  asrUrl: string;
  chatModel: string;
  reasoningEffort: string;
  asrModel: string;
  maxTurnSeconds: number;
  maxTurnsPerDay: number;
  maxOutputTokens: number;
  maxHistory: number;
  devices: DeviceToken[];
  /** 空なら Origin を見ない（Even アプリの WebView の Origin は、実機で確かめてから絞る） */
  allowedOrigins: string[];
  systemPrompt: string;
}

/**
 * G2 の画面（全角 20 字 × 5 行ほど）で読む前提の指示。
 * 端末からは変えられない（キーを持つ側が、何に使わせるかを決める）。
 */
export const DEFAULT_SYSTEM_PROMPT = [
  'あなたは、スマートグラスの小さな画面に答えを出すアシスタントです。',
  '利用者は声で問いかけ、答えは文字だけで読みます。',
  '日本語で、結論から、200 字以内で答えてください。',
  'Markdown・表・絵文字・URL は使わず、短い文と改行だけで書いてください。',
  '聞き取りの誤りがありそうなときは、意図を推し量って答えてください。',
].join('\n');

function intFrom(env: NodeJS.ProcessEnv, name: string, fallback: number, min: number, max: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} は ${min}〜${max} の整数にしてください`);
  }
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const apiKey = env.MODEL_API_KEY ?? '';
  if (!apiKey) throw new Error('MODEL_API_KEY がありません（.env.example を見てください）');
  const devices = parseDeviceTokens(env.DEVICE_TOKENS);
  if (devices.length === 0) throw new Error('DEVICE_TOKENS がありません（npm run new-token で作れます）');

  const apiBase = (env.META_API_BASE ?? 'https://api.meta.ai/v1').replace(/\/$/, '');
  return {
    port: intFrom(env, 'PORT', 8787, 1, 65535),
    apiKey,
    apiBase,
    asrUrl: `${apiBase.replace(/^http/, 'ws')}/asr/realtime`,
    chatModel: env.CHAT_MODEL || 'muse-spark-1.3',
    reasoningEffort: env.REASONING_EFFORT || 'low',
    asrModel: env.ASR_MODEL || 'muse-voice-transcribe-1.0',
    maxTurnSeconds: intFrom(env, 'MAX_TURN_SECONDS', 30, 3, 120),
    maxTurnsPerDay: intFrom(env, 'MAX_TURNS_PER_DAY', 200, 1, 10_000),
    maxOutputTokens: intFrom(env, 'MAX_OUTPUT_TOKENS', 1500, 100, 32_000),
    maxHistory: intFrom(env, 'MAX_HISTORY', 8, 0, 50),
    devices,
    allowedOrigins: (env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    systemPrompt: env.SYSTEM_PROMPT || DEFAULT_SYSTEM_PROMPT,
  };
}
