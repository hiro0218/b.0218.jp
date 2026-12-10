import { describe, expect, it } from 'vitest';
import { tagKey } from './key';

describe('tagKey', () => {
  it('表示名を小文字化して返す', () => {
    expect(tagKey('TypeScript')).toBe('typescript');
  });

  it('既に小文字の名前はそのまま返す', () => {
    expect(tagKey('react')).toBe('react');
  });

  it('空文字列は空文字列を返す', () => {
    expect(tagKey('')).toBe('');
  });

  it('日本語の名前は変化しない', () => {
    expect(tagKey('日本語')).toBe('日本語');
  });
});
