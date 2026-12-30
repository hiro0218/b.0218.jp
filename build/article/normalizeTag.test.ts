import { describe, expect, it } from 'vitest';
import { buildTagNormalizationMap, normalizeTags } from './normalizeTag';

describe('buildTagNormalizationMap', () => {
  it('最も出現回数が多い表記を正規化結果とすること', () => {
    const posts = [
      { tags: ['TypeScript', 'react'] },
      { tags: ['typescript', 'React'] },
      { tags: ['TypeScript', 'React'] },
    ];

    const map = buildTagNormalizationMap(posts);

    expect(map.get('typescript')).toBe('TypeScript');
    expect(map.get('react')).toBe('React');
  });
});

describe('normalizeTags', () => {
  it('正規化マップに基づいてタグを変換すること', () => {
    const normMap = new Map([
      ['typescript', 'TypeScript'],
      ['react', 'React'],
    ]);

    const result = normalizeTags(['typescript', 'REACT', 'Unknown'], normMap);

    expect(result).toEqual(['TypeScript', 'React', 'Unknown']);
  });
});
