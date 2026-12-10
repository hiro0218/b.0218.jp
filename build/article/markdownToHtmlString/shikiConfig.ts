import type { RehypeShikiOptions } from '@shikijs/rehype';
import type { ElementContent } from 'hast';

const PLAIN_TEXT_LANGS = new Set(['text', 'plaintext', 'txt', 'plain']);

function collectText(nodes: ElementContent[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return node.value;
        case 'element':
          return collectText(node.children);
        case 'comment':
        case 'raw':
          return '';
      }
    })
    .join('');
}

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
      line(node) {
        if (this.options.lang !== 'diff') return;
        const text = collectText(node.children);
        if (text.startsWith('+')) {
          node.properties['data-diff'] = 'add';
        } else if (text.startsWith('-')) {
          node.properties['data-diff'] = 'remove';
        }
      },
    },
  ],
};
