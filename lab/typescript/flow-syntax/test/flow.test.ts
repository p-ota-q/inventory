import { describe, expect, it } from 'vitest';
import { displayLabel, flowSource, parseFlow, parseFlowSource, toFlowText, toJson, toMermaid } from '../src/flow.ts';

describe('parseFlow', () => {
  it('stateDiagram の書き方を読む', () => {
    const { flow, issues } = parseFlow(`
stateDiagram-v2
  [*] --> 一覧
  一覧 --> 詳細: 行をタップ
  詳細 --> 一覧 : 閉じる
  詳細 --> [*]
`);
    expect(issues).toEqual([]);
    expect(flow.screens.map((s) => s.name)).toEqual(['一覧', '詳細']);
    expect(flow.starts).toEqual(['一覧']);
    expect(flow.links).toEqual([
      { from: '一覧', to: '詳細', label: '行をタップ', kind: 'navigate' },
      { from: '詳細', to: '一覧', label: '閉じる', kind: 'navigate' },
    ]);
  });

  it('flowchart の id[ラベル] と |文言| を読む', () => {
    const { flow, issues } = parseFlow(`
flowchart LR
  a[ログイン] -->|送信| b(ホーム)
  b --> c{"設定: 通知"}
  b -.->|ヘルプ| d([ヘルプ])
`);
    expect(issues).toEqual([]);
    expect(flow.screens).toEqual([
      { key: 'a', name: 'ログイン' },
      { key: 'b', name: 'ホーム' },
      { key: 'c', name: '設定: 通知' },
      { key: 'd', name: 'ヘルプ' },
    ]);
    expect(flow.links).toEqual([
      { from: 'a', to: 'b', label: '送信', kind: 'navigate' },
      { from: 'b', to: 'c', label: '', kind: 'navigate' },
      { from: 'b', to: 'd', label: 'ヘルプ', kind: 'overlay' },
    ]);
  });

  it('つながった矢印を 1 行で書ける', () => {
    const { flow } = parseFlow('A --> B --> C: 次へ');
    expect(flow.links).toEqual([
      { from: 'A', to: 'B', label: '', kind: 'navigate' },
      { from: 'B', to: 'C', label: '次へ', kind: 'navigate' },
    ]);
  });

  it('戻る・重ねて開く・矢印のない画面', () => {
    const { flow, issues } = parseFlow(`
編集 --> [back]: キャンセル
編集 -.-> 確認
確認 --> [戻る]
ひとりの画面
`);
    expect(issues).toEqual([]);
    expect(flow.screens.map((s) => s.key)).toEqual(['編集', '確認', 'ひとりの画面']);
    expect(flow.links).toEqual([
      { from: '編集', to: null, label: 'キャンセル', kind: 'back' },
      { from: '編集', to: '確認', label: '', kind: 'overlay' },
      { from: '確認', to: null, label: '', kind: 'back' },
    ]);
  });

  it('引用符で、空白やコロンの入った名前を書ける', () => {
    const { flow } = parseFlow('"商品 一覧" --> "注文: 確認": 買う');
    expect(flow.screens.map((s) => s.name)).toEqual(['商品 一覧', '注文: 確認']);
    expect(flow.links[0].label).toBe('買う');
  });

  it('|文言| の中のコロンで区切らない', () => {
    const { flow } = parseFlow('A -->|時刻: 10 時| B');
    expect(flow.links).toEqual([{ from: 'A', to: 'B', label: '時刻: 10 時', kind: 'navigate' }]);
  });

  it('全角のコロンも文言の区切りにする', () => {
    const { flow } = parseFlow('一覧 --> 詳細：開く');
    expect(flow.links[0]).toMatchObject({ to: '詳細', label: '開く' });
  });

  it('コメントと Mermaid の見た目の指定を読み飛ばす', () => {
    const { flow, issues } = parseFlow(`
%% メモ
direction LR
classDef x fill:#fff
A --> B
`);
    expect(issues).toEqual([]);
    expect(flow.links).toHaveLength(1);
  });

  it('Mermaid の言葉で始まる名前でも、矢印があれば画面として読む', () => {
    const { flow } = parseFlow('note --> style: 開く');
    expect(flow.links).toEqual([{ from: 'note', to: 'style', label: '開く', kind: 'navigate' }]);
    const text = toFlowText(flow);
    expect(text).toContain('"note" --> "style": 開く');
    expect(parseFlow(text).flow).toEqual(flow);
  });

  it('読めない矢印（---）は、画面の名前にせず知らせる', () => {
    const { flow, issues } = parseFlow('A --- B');
    expect(flow.screens).toEqual([]);
    expect(issues).toHaveLength(1);
  });

  it('読めない行は行番号つきで知らせ、ほかの行は読む', () => {
    const { flow, issues } = parseFlow('A -->\n[back] --> A\n[*] --> [back]\nA --> B');
    expect(issues.map((i) => i.line)).toEqual([1, 2, 3]);
    expect(flow.links).toEqual([{ from: 'A', to: 'B', label: '', kind: 'navigate' }]);
  });

  it('あとで書いた id[ラベル] で名前を直す', () => {
    const { flow } = parseFlow('a --> b\nb[詳細]');
    expect(flow.screens.find((s) => s.key === 'b')?.name).toBe('詳細');
  });
});

describe('displayLabel', () => {
  it('文言が空なら、行き先の名前か「戻る」にする', () => {
    const { flow } = parseFlow('a[一覧] --> b[詳細]\nb --> [back]');
    expect(displayLabel(flow.links[0], flow)).toBe('詳細へ');
    expect(displayLabel(flow.links[1], flow)).toBe('戻る');
  });
});

describe('toFlowText', () => {
  const source = `
[*] --> 一覧
一覧 --> 詳細: 行をタップ
詳細 -.-> "削除の確認": 削除
"削除の確認" --> [back]: やめる
"商品 一覧" --> 一覧
ひとり
`;

  it('読み戻すと同じ流れになる', () => {
    const first = parseFlow(source).flow;
    const text = toFlowText(first);
    const second = parseFlow(text);
    expect(second.issues).toEqual([]);
    expect(second.flow).toEqual(first);
  });

  it('flowchart の id とラベルも残す', () => {
    const first = parseFlow('a[ログイン] -->|送信| b["ホーム \\"新\\""]').flow;
    const text = toFlowText(first);
    expect(text).toContain('a["ログイン"]');
    expect(parseFlow(text).flow).toEqual(first);
  });

  it('記号の入った名前と文言の改行を逃がす', () => {
    const flow = {
      screens: [
        { key: 'x', name: 'A --> B' },
        { key: '[*]', name: '[*]' },
      ],
      links: [{ from: 'x', to: '[*]', label: '1 行目\n2 行目', kind: 'navigate' as const }],
      starts: [],
    };
    const text = toFlowText(flow);
    expect(text).toContain('x["A --> B"] --> "[*]": 1 行目 2 行目');
    const back = parseFlow(text).flow;
    expect(back.screens.map((s) => s.key)).toEqual(['x', '[*]']);
    expect(back.screens.map((s) => s.name)).toEqual(['A --> B', '[*]']);
    expect(back.links[0].label).toBe('1 行目 2 行目');
  });
});

describe('toMermaid', () => {
  it('Mermaid の flowchart にする', () => {
    const { flow } = parseFlow('[*] --> 一覧\n一覧 --> 詳細: "開く"\n詳細 -.-> 確認\n確認 --> [back]');
    expect(toMermaid(flow)).toBe(
      [
        'flowchart LR',
        '  s1["一覧"]',
        '  s2["詳細"]',
        '  s3["確認"]',
        '  start(("開始"))',
        '  start --> s1',
        '  back(("前の画面"))',
        '  s1 -->|"#quot;開く#quot;"| s2',
        '  s2 -.-> s3',
        '  s3 -.-> back',
        '',
      ].join('\n'),
    );
  });
});

describe('toJson', () => {
  it('名前でつながりを書く', () => {
    const { flow } = parseFlow('[*] --> a[一覧]\na --> [back]: 戻る');
    expect(JSON.parse(toJson(flow))).toEqual({
      format: 'figma-flow-sketch',
      version: 1,
      screens: [{ name: '一覧' }],
      starts: ['一覧'],
      links: [{ from: '一覧', to: null, label: '戻る', kind: 'back' }],
    });
  });
});

describe('flowSource・parseFlowSource', () => {
  const md = [
    '# 見本',
    '',
    '```text',
    '一覧 --> 違う',
    '```',
    '',
    '```flow',
    '[*] --> 一覧',
    '一覧 --> 詳細: 開く',
    '一覧 -->',
    '```',
    '',
    '```flow',
    '二つ目 --> 読まない',
    '```',
    '',
    '## 一覧',
    '',
    '(開く)',
  ].join('\n');

  it('.flow.md なら、最初の流れのコードブロックだけを取り出す', () => {
    expect(flowSource(md)).toEqual({
      text: '[*] --> 一覧\n一覧 --> 詳細: 開く\n一覧 -->',
      lineOffset: 7,
      fenced: true,
    });
  });

  it('コードブロックがなければ、そのまま返す', () => {
    expect(flowSource('A --> B')).toEqual({ text: 'A --> B', lineOffset: 0, fenced: false });
  });

  it('読めない行の番号を、元の文字での番号にする', () => {
    const result = parseFlowSource(md);
    expect(result.fenced).toBe(true);
    expect(result.flow.screens.map((s) => s.name)).toEqual(['一覧', '詳細']);
    expect(result.issues).toEqual([{ line: 10, message: '矢印の後に画面の名前がありません' }]);
  });

  it('そのままの流れの文字は parseFlow と同じに読む', () => {
    const text = '[*] --> A\nA -.-> B: 開く\nB --> [back]';
    expect(parseFlowSource(text)).toEqual({ ...parseFlow(text), fenced: false });
  });
});
