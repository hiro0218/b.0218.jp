import { describe, expect, it } from 'vitest';
import { tagKey } from './key';

describe('tagKey', () => {
  it('表示名を小文字化して返す', () => {
    expect(tagKey('TypeScript')).toBe('typescript');
  });
});
