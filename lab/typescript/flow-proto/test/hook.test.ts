import { describe, expect, it } from 'vitest';

import { runHook } from '../src/hook.ts';
import { example, specText } from './helpers.ts';

const event = (path: unknown) => JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_input: { file_path: path } });

describe('runHook', () => {
  it('.flow.md 以外は何もしない', () => {
    const read = () => {
      throw new Error('読まないはず');
    };
    expect(runHook(event('/p/README.md'), read)).toEqual({ code: 0, stderr: '' });
    expect(runHook(event(42), read)).toEqual({ code: 0, stderr: '' });
    expect(runHook('{"tool_input": null}', read)).toEqual({ code: 0, stderr: '' });
    expect(runHook('壊れた JSON', read)).toEqual({ code: 0, stderr: '' });
  });

  it('問題がなければ黙って通す（情報だけなら通す）', () => {
    expect(runHook(event('/p/a.flow.md'), () => example())).toEqual({ code: 0, stderr: '' });
    expect(runHook(event('/p/a.flow.md'), () => specText('[*] --> A', '## A\n'))).toEqual({ code: 0, stderr: '' });
  });

  it('エラーか注意があれば、終了コード 2 で Claude に返す', () => {
    const result = runHook(event('/p/a.flow.md'), () => specText('[*] --> A', '## A\n## B\n'));
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('/p/a.flow.md:8: エラー: 「B」は流れにない画面です');
  });

  it('ファイルが読めなければ通す', () => {
    expect(
      runHook(event('/p/gone.flow.md'), () => {
        throw new Error('ENOENT');
      }),
    ).toEqual({ code: 0, stderr: '' });
  });
});
