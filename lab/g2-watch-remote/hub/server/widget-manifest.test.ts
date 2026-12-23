import { describe, expect, it } from 'vitest';
import { WIDGET_FIELDS } from './widget.ts';
import { widgetFiles, widgetLayout, widgetManifest } from './widget-manifest.ts';

describe('ウィジェットのファイル', () => {
  it('小さい形・広げた形とも、8 行を枠の中に並べる', () => {
    const layout = widgetLayout();
    for (const [view, width] of [
      [layout.card, 352],
      [layout.expanded, 576],
    ] as const) {
      expect(view.containerTotalNum).toBe(8);
      expect(view.textObject.map((text) => text.containerName)).toEqual([...WIDGET_FIELDS]);
      expect(view.textObject.map((text) => text.containerID)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
      for (const text of view.textObject) {
        expect(text.xPosition + text.width).toBeLessThanOrEqual(width);
        expect(text.yPosition + text.height).toBeLessThanOrEqual(288);
      }
      expect(view.imageObject).toEqual([]);
    }
  });

  it('取りに行く先と知らせの先は HTTPS で、合言葉は ?w= に入れる', () => {
    const manifest = widgetManifest('https://pc.example.ts.net/', 'a b') as {
      data: { interval: number; endpoint: string; request: { url: string }; responseMap: Record<string, string> };
      bindings: Record<string, { from: string }>;
      notify: { interval: number; endpoint: string };
    };
    expect(manifest.data.endpoint).toBe('https://pc.example.ts.net/widget?w=a%20b');
    expect(manifest.data.request.url).toBe(manifest.data.endpoint);
    expect(manifest.data.interval).toBeGreaterThanOrEqual(60);
    expect(manifest.notify).toEqual({ interval: 60, endpoint: 'https://pc.example.ts.net/notify?w=a%20b' });
    expect(manifest.data.responseMap.s1).toBe('$.s1');
    expect(manifest.bindings.counts).toEqual({ from: 'data.counts' });
  });

  it('dist/widget に 2 つのファイルを置く', () => {
    expect(Object.keys(widgetFiles('https://pc.example.ts.net', 't'))).toEqual(['widget/manifest.json', 'widget/layout.json']);
  });
});
