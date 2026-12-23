// プラグインの本体（code.ts）と画面（ui.ts）のあいだでやりとりする形

import type { Scope } from './build-prototype';
import type { Prototype } from './prototype';

export interface ExportOptions {
  scope: Scope;
  /** 画像の倍率 */
  scale: 1 | 2;
  /** JPG は軽い。重ねて開く画面は、角の透明を残すため JPG を選んでも PNG にする */
  format: 'PNG' | 'JPG';
}

export interface ExportedImage {
  screenId: string;
  format: 'PNG' | 'JPG';
  bytes: Uint8Array;
}

export type UiToPlugin =
  | { type: 'ready' }
  | { type: 'export'; options: ExportOptions }
  | { type: 'notify'; message: string };

export type PluginToUi =
  | { type: 'init'; title: string }
  | { type: 'progress'; done: number; total: number }
  | { type: 'exported'; prototype: Prototype; images: ExportedImage[]; notes: string[] }
  | { type: 'error'; message: string };
