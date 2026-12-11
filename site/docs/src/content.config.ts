import { defineCollection } from 'astro:content';
import { docsLoader, i18nLoader } from '@astrojs/starlight/loaders';
import { docsSchema, i18nSchema } from '@astrojs/starlight/schema';

export const collections = {
  // 中身は site/docs/build.py が src/content/docs/ に毎回作る
  docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
  // 画面の文言の日本語訳の足りない分（検索の結果の件数など）。src/content/i18n/ja.json
  i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema() }),
};
