import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { root, vendoredFiles } from '../scripts/sync-flow-syntax.ts';

describe('vendor/flow-syntax', () => {
  it.each(vendoredFiles)('%s の写しが元と同じ（違えば npm run sync-syntax）', (from, to) => {
    expect(readFileSync(join(root, to), 'utf8')).toBe(readFileSync(join(root, from), 'utf8'));
  });
});
