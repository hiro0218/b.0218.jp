import { defineGlobalStyles } from '@pandacss/dev';

/**
 * Shiki のシンタックスハイライトのスタイル
 *
 * Shiki は、テーマの色を次の CSS 変数で渡す。
 * - --shiki-light: ライトテーマのトークンの色
 * - --shiki-dark: ダークテーマのトークンの色
 * - --shiki-light-bg: ライトテーマの背景色
 * - --shiki-dark-bg: ダークテーマの背景色
 */
export const shikiCss = defineGlobalStyles({
  '.shiki': {
    overflow: 'auto',
  },

  // 言語名のラベル
  'pre > code[data-language]::before': {
    content: 'attr(data-language)',
    marginBottom: 'var(--spacing-75)',
    display: 'block',
    fontSize: 'var(--font-sizes-xs)',
    color: 'var(--colors-gray-700)',
    pointerEvents: 'none',
  },

  // ライトモード
  'html:not(.dark) .shiki, html:not(.dark) .shiki span': {
    color: 'var(--shiki-light)',
  },

  // ダークモード
  '.dark .shiki, .dark .shiki span': {
    color: 'var(--shiki-dark)',
  },

  // 差分の強調
  '.shiki .line[data-diff="add"]': {
    backgroundColor: '#e6ffec',
  },
  '.shiki .line[data-diff="remove"]': {
    backgroundColor: '#ffebe9',
  },
  '.dark .shiki .line[data-diff="add"]': {
    backgroundColor: 'rgba(46, 160, 67, 0.15)',
  },
  '.dark .shiki .line[data-diff="remove"]': {
    backgroundColor: 'rgba(248, 81, 73, 0.15)',
  },
});
