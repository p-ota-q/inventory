import { describe, expect, it } from 'vitest';
import { findDevice, hashToken, parseDeviceTokens } from './auth.js';
import { loadConfig } from './config.js';
import { TurnLimiter } from './limits.js';
import { parseClientMessage } from './protocol.js';
import { deltaText, SseParser } from './sse.js';

describe('parseClientMessage', () => {
  it('決まった形だけを受ける', () => {
    expect(parseClientMessage('{"type":"hello","token":"abc","version":1}')).toEqual({
      type: 'hello',
      token: 'abc',
      version: 1,
    });
    expect(parseClientMessage('{"type":"start","model":"x"}')).toEqual({ type: 'start' });
    expect(parseClientMessage('{"type":"hello","token":""}')).toBeNull();
    expect(parseClientMessage('{"type":"session.update"}')).toBeNull();
    expect(parseClientMessage('not json')).toBeNull();
    expect(parseClientMessage('null')).toBeNull();
  });
});

describe('合言葉', () => {
  const tokens = parseDeviceTokens(`phone:${hashToken('secret-1')}, tablet:${hashToken('secret-2')}`);

  it('ハッシュと比べて端末の名前を返す', () => {
    expect(findDevice(tokens, 'secret-1')).toBe('phone');
    expect(findDevice(tokens, 'secret-2')).toBe('tablet');
    expect(findDevice(tokens, 'secret-3')).toBeNull();
  });

  it('形の違う設定は、起動時に止める', () => {
    expect(() => parseDeviceTokens('phone:1234')).toThrow();
    expect(parseDeviceTokens('')).toEqual([]);
  });
});

describe('TurnLimiter', () => {
  it('1 日の回数を数え、日付が変わると戻る', () => {
    let now = Date.parse('2026-12-19T10:00:00Z');
    const limiter = new TurnLimiter(2, () => now);
    expect(limiter.take('a')).toBe(true);
    expect(limiter.take('a')).toBe(true);
    expect(limiter.take('a')).toBe(false);
    expect(limiter.remaining('a')).toBe(0);
    expect(limiter.remaining('b')).toBe(2);
    now = Date.parse('2026-12-20T00:00:01Z');
    expect(limiter.take('a')).toBe(true);
  });
});

describe('SseParser', () => {
  it('途中で切れて届いても、そろってから返す', () => {
    const parser = new SseParser();
    expect(parser.push('data: {"choices":[{"delta":{"content":"こん"}}]}\n')).toEqual([]);
    const out = parser.push('\ndata: {"choices":[{"delta":{"content":"にちは"}}]}\r\n\r\ndata: [DONE]\n\n');
    expect(out.map(deltaText)).toEqual(['こん', 'にちは', null]);
  });

  it('中身のない差分（役割だけ・考え中）は飛ばす', () => {
    expect(deltaText('{"choices":[{"delta":{"role":"assistant"}}]}')).toBeNull();
    expect(deltaText('{"choices":[{"delta":{"content":""}}]}')).toBeNull();
    expect(deltaText('{broken')).toBeNull();
  });
});

describe('loadConfig', () => {
  const base = { MODEL_API_KEY: 'LLM_1_x', DEVICE_TOKENS: `phone:${hashToken('t')}` };

  it('既定値を入れ、wss の口を作る', () => {
    const config = loadConfig(base);
    expect(config.chatModel).toBe('muse-spark-1.3');
    expect(config.asrModel).toBe('muse-voice-transcribe-1.0');
    expect(config.asrUrl).toBe('wss://api.meta.ai/v1/asr/realtime');
    expect(config.maxTurnSeconds).toBe(30);
  });

  it('キーか合言葉がなければ起動しない', () => {
    expect(() => loadConfig({ DEVICE_TOKENS: base.DEVICE_TOKENS })).toThrow(/MODEL_API_KEY/);
    expect(() => loadConfig({ MODEL_API_KEY: 'k' })).toThrow(/DEVICE_TOKENS/);
    expect(() => loadConfig({ ...base, MAX_TURN_SECONDS: '999' })).toThrow(/MAX_TURN_SECONDS/);
  });
});
