import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** 見本の Markdown */
export function example(): string {
  return readFileSync(join(here, '..', 'examples', 'lending.flow.md'), 'utf8');
}

/** 流れだけの短い Markdown を作る */
export function specText(flow: string, rest = ''): string {
  return `# テスト\n\n\`\`\`flow\n${flow}\n\`\`\`\n\n${rest}`;
}
