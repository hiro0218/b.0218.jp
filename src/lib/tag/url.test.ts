import { describe, expect, it } from 'vitest';
import { tagFromUrlPath, tagUrlPath } from './url';

describe('tagFromUrlPath', () => {
  it('エンコード済みのセグメントを表示名に戻す', () => {
    expect(tagFromUrlPath('Web%20Components')).toBe('Web Components');
  });

  it('tagUrlPath の逆変換になる', () => {
    const name = 'Vue.js & Nuxt';
    expect(tagFromUrlPath(tagUrlPath(name))).toBe(name);
  });

  it('不正な % エスケープを含む入力は元の文字列をそのまま返す', () => {
    expect(tagFromUrlPath('100%')).toBe('100%');
    expect(tagFromUrlPath('%E3%')).toBe('%E3%');
  });
});
