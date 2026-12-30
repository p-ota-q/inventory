// プラグインの画面（iframe の中で動く）。本体（code.ts）とはメッセージでやりとりする。

import { parseFlowSource } from './flow';
import type { ParseIssue } from './flow';
import type { PluginToUi, UiToPlugin } from './messages';
import { isPresetName } from './layout';

const SAMPLE = `%% 書き方の例。1 行に 1 つのつながり
[*] --> 一覧
一覧 --> 詳細: 行をタップ
詳細 --> 編集: 編集する
編集 --> 詳細: 保存
編集 --> [back]: キャンセル
詳細 -.-> 削除の確認: 削除
削除の確認 --> 一覧: 削除する
削除の確認 --> [back]: やめる
`;

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`#${id} がありません`);
  }
  return element as T;
}

const input = byId<HTMLTextAreaElement>('input');
const summary = byId<HTMLDivElement>('summary');
const issuesList = byId<HTMLUListElement>('issues');
const preset = byId<HTMLSelectElement>('preset');
const output = byId<HTMLTextAreaElement>('output');
const notesList = byId<HTMLUListElement>('notes');

let exported: { text: string; mermaid: string; json: string } | null = null;

function send(message: UiToPlugin): void {
  parent.postMessage({ pluginMessage: message }, '*');
}

function fillList(list: HTMLUListElement, items: string[]): void {
  list.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      return li;
    }),
  );
}

function showIssues(issues: ParseIssue[]): void {
  fillList(
    issuesList,
    issues.map((i) => `${i.line} 行目: ${i.message}`),
  );
}

function refreshPreview(): void {
  const { flow, issues, fenced } = parseFlowSource(input.value);
  // flow-proto の .flow.md を貼ったときは、流れのコードブロックだけを読む
  const from = fenced ? '（.flow.md の流れのコードブロックから）' : '';
  summary.textContent = `画面 ${flow.screens.length} 個・つながり ${flow.links.length} 個${from}`;
  showIssues(issues);
}

function selectedFormat(): 'text' | 'mermaid' | 'json' {
  const radios = [...document.querySelectorAll<HTMLInputElement>('input[name="format"]')];
  const value = radios.find((radio) => radio.checked)?.value;
  return value === 'mermaid' || value === 'json' ? value : 'text';
}

function showExported(): void {
  if (exported === null) {
    return;
  }
  output.value = exported[selectedFormat()];
}

input.value = SAMPLE;
refreshPreview();
input.addEventListener('input', refreshPreview);

byId<HTMLButtonElement>('generate').addEventListener('click', () => {
  const value = preset.value;
  send({ type: 'generate', text: input.value, preset: isPresetName(value) ? value : 'mobile' });
});

byId<HTMLButtonElement>('export').addEventListener('click', () => {
  send({ type: 'export' });
});

for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="format"]')) {
  radio.addEventListener('change', showExported);
}

byId<HTMLButtonElement>('copy').addEventListener('click', () => {
  if (output.value === '') {
    return;
  }
  // プラグインの iframe では Clipboard API が使えないことがあるので、選んでコピーする
  output.select();
  const ok = document.execCommand('copy');
  send({ type: 'notify', message: ok ? 'コピーしました' : 'コピーできませんでした。選んでコピーしてください' });
});

byId<HTMLButtonElement>('save').addEventListener('click', () => {
  if (output.value === '') {
    return;
  }
  const format = selectedFormat();
  const name = format === 'json' ? 'flow.json' : format === 'mermaid' ? 'flow.mmd' : 'flow.txt';
  const type = format === 'json' ? 'application/json' : 'text/plain';
  const url = URL.createObjectURL(new Blob([output.value], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
});

byId<HTMLButtonElement>('reuse').addEventListener('click', () => {
  if (exported === null) {
    return;
  }
  input.value = exported.text;
  refreshPreview();
});

window.onmessage = (event: MessageEvent<{ pluginMessage?: PluginToUi }>) => {
  const message = event.data.pluginMessage;
  if (message === undefined) {
    return;
  }
  if (message.type === 'generated') {
    showIssues(message.issues);
  } else if (message.type === 'exported') {
    exported = { text: message.text, mermaid: message.mermaid, json: message.json };
    showExported();
    fillList(notesList, [`画面 ${message.screens} 個・つながり ${message.links} 個`, ...message.notes]);
  } else if (message.type === 'error') {
    showIssues(message.issues ?? []);
    send({ type: 'notify', message: message.message });
  }
};
