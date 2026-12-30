import type { RehypeShikiOptions } from '@shikijs/rehype';

const PLAIN_TEXT_LANGS = new Set(['text', 'plaintext', 'txt', 'plain']);

export const shikiConfig: RehypeShikiOptions = {
  cache: new Map(),
  fallbackLanguage: 'text',
  langs: [],
  lazy: true,
  themes: {
    light: 'one-light',
    dark: 'one-dark-pro',
  },
  defaultColor: false,
  transformers: [
    {
      name: 'add-language-attribute',
      code(node) {
        const lang = this.options.lang;
        if (lang && !PLAIN_TEXT_LANGS.has(lang)) {
          node.properties['data-language'] = lang;
        }
      },
    },
    {
      name: 'diff-line-highlight',
      line(node, line) {
        if (this.options.lang !== 'diff') return;
        const text = this.source.split('\n')[line - 1];
        if (text.startsWith('+')) {
          node.properties['data-diff'] = 'add';
        } else if (text.startsWith('-')) {
          node.properties['data-diff'] = 'remove';
        }
      },
    },
  ],
};
