import { describe, expect, it } from 'vitest';

import { toScenarios } from '../src/scenarios.ts';
import { parseSpec } from '../src/spec.ts';
import { example, specText } from './helpers.ts';

describe('toScenarios', () => {
  it('開始から近い順に、つながりごとの Given / When / Then を作る', () => {
    const md = toScenarios(parseSpec(example()));
    expect(md.startsWith('# 備品の貸し出し（たたき台）: シナリオのたたき台\n')).toBe(true);
    const headings = md.split('\n').filter((l) => l.startsWith('## '));
    expect(headings).toEqual(['## 一覧', '## 詳細', '## 絞り込み', '## 申請', '## 完了', '## 全体で確かめること（未決）']);
    expect(md).toContain(
      [
        '### 7. 申請で「申請する」',
        '',
        '- Given: 「申請」を開いている',
        '  （開き方: 一覧から「行を選ぶ」→「借りる」）',
        '- When: 「申請する」を押す',
        '- Then: 「完了」が開く',
      ].join('\n'),
    );
    expect(md).toContain('- Then: 「絞り込み」が上に重なって開く');
    expect(md).toContain('- Then: 前の画面に戻る');
    expect(md).toContain('確かめること（未決）\n\n- 貸出中の物も一覧に出すか');
    expect(md).toContain('- 貸し出しに上長の承認を挟むか');
    expect(md).not.toContain('期限の日数'); // メモは入れない
  });

  it('文言のないつながりは「〜へ」、たどり着けない画面はそう書く', () => {
    const md = toScenarios(parseSpec(specText('[*] --> A\nB --> A')));
    expect(md).toContain('- When: 「Aへ」を押す');
    expect(md).toContain('（開始の画面からたどり着けない。流れを確かめる）');
    expect(md.startsWith('# テスト: ')).toBe(true);
  });
});
