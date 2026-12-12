// プラグインの本体（code.ts）と画面（ui.ts）のあいだでやりとりする形

import type { ParseIssue } from './flow';
import type { PresetName } from './layout';

export type UiToPlugin =
  | { type: 'generate'; text: string; preset: PresetName }
  | { type: 'export' }
  | { type: 'notify'; message: string };

export type PluginToUi =
  | { type: 'generated'; screens: number; links: number; issues: ParseIssue[] }
  | { type: 'exported'; text: string; mermaid: string; json: string; notes: string[]; screens: number; links: number }
  | { type: 'error'; message: string; issues?: ParseIssue[] };
