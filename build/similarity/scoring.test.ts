import { describe, expect, it } from 'vitest';
import {
  calculateBm25Idf,
  calculateDocFrequency,
  calculateIdfWeightedJaccard,
  calculateSublinearTf,
  filterRareTerms,
} from './scoring';

describe('calculateSublinearTf', () => {
  it('空配列の場合、空オブジェクトを返す', () => {
    const result = calculateSublinearTf([]);
    expect(result).toEqual({});
  });

  it('単一出現のタームに対して 1 + log(1) = 1 を返す', () => {
    const result = calculateSublinearTf(['react']);
    expect(result.react).toBeCloseTo(1, 5);
  });

  it('複数出現のタームに対してサブリニア TF を返す', () => {
    // 'react' が 3 回出現 → 1 + log(3) ≈ 2.0986
    const result = calculateSublinearTf(['react', 'next', 'react', 'react']);
    expect(result.react).toBeCloseTo(1 + Math.log(3), 5);
    expect(result.next).toBeCloseTo(1, 5);
  });
});

describe('calculateBm25Idf', () => {
  it('BM25 IDF の計算式が正しいこと', () => {
    // N=10、df=3 のとき log((10 - 3 + 0.5) / (3 + 0.5) + 1) = log(7.5/3.5 + 1) = log(3.1429)
    const result = calculateBm25Idf(10, { term: 3 });
    const expected = Math.log((10 - 3 + 0.5) / (3 + 0.5) + 1);
    expect(result.term).toBeCloseTo(expected, 5);
  });
});

describe('filterRareTerms', () => {
  it('df < 2 のタームを除外すること', () => {
    const docFrequency = { rare: 1, common: 5, medium: 2 };
    const result = filterRareTerms(docFrequency);

    expect(result.rare).toBeUndefined();
    expect(result.common).toBe(5);
    expect(result.medium).toBe(2);
  });

  it('全タームが df >= 2 の場合、全て残ること', () => {
    const docFrequency = { a: 2, b: 3, c: 10 };
    const result = filterRareTerms(docFrequency);

    expect(Object.keys(result).length).toBe(3);
  });

  it('全タームが df < 2 の場合、空オブジェクトを返す', () => {
    const docFrequency = { a: 1, b: 1 };
    const result = filterRareTerms(docFrequency);

    expect(result).toEqual({});
  });
});

describe('calculateDocFrequency', () => {
  it('空配列の場合、空オブジェクトを返す', () => {
    const result = calculateDocFrequency([]);
    expect(result).toEqual({});
  });

  it('空の文書が混在しても正しく計算すること', () => {
    const contents = [['react'], [], ['react', 'next']];
    const result = calculateDocFrequency(contents);

    expect(result.react).toBe(2);
    expect(result.next).toBe(1);
  });
});

describe('calculateIdfWeightedJaccard', () => {
  it('共通タグがない場合、0 を返す', () => {
    const tagIdf = { react: 2.0, vue: 1.5 };
    const result = calculateIdfWeightedJaccard(['react'], ['vue'], tagIdf);
    expect(result).toBeCloseTo(0, 5);
  });

  it('片方が空配列の場合、0 を返す', () => {
    const tagIdf = { react: 2.0 };
    expect(calculateIdfWeightedJaccard([], ['react'], tagIdf)).toBe(0);
    expect(calculateIdfWeightedJaccard(['react'], [], tagIdf)).toBe(0);
  });

  it('IDF が高いタグの共通が重み付けに反映されること', () => {
    // rare タグ (IDF=5.0) が共通 vs common タグ (IDF=0.5) が共通
    const tagIdf = { rare: 5.0, common: 0.5, other: 1.0 };

    // rare が共通: numerator=5.0, denominator=5.0+1.0=6.0 → 5/6=0.833
    const resultRare = calculateIdfWeightedJaccard(['rare', 'other'], ['rare'], tagIdf);

    // common が共通: numerator=0.5, denominator=0.5+1.0=1.5 → 0.5/1.5=0.333
    const resultCommon = calculateIdfWeightedJaccard(['common', 'other'], ['common'], tagIdf);

    expect(resultRare).toBeGreaterThan(resultCommon);
  });

  it('IDF スコアが 0 のタグは無視されること', () => {
    const tagIdf = { react: 2.0 };
    // 'unknown' は tagIdf に存在しないので IDF=0、無視される
    const result = calculateIdfWeightedJaccard(['react', 'unknown'], ['react'], tagIdf);
    // 分子 2.0、分母 2.0 なので 1.0
    expect(result).toBeCloseTo(1.0, 5);
  });
});
