import type { TagIndex } from '@/types/source';

/**
 * タグ間の Jaccard 類似度を計算し、隣接マップを構築する
 *
 * @param tagIndex - タグ名 → 記事スラッグ配列のマッピング
 * @returns タグ間の Jaccard スコアを格納した隣接マップ
 */
export function buildJaccardAdjacency(tagIndex: TagIndex): Map<string, Map<string, number>> {
  const tagNames = Object.keys(tagIndex);
  const tagArticleSets = tagNames.map((t) => new Set(tagIndex[t]));
  const neighbors = tagNames.map(() => new Map<string, number>());

  for (let i = 0; i < tagNames.length; i++) {
    const a = tagNames[i];
    const setA = tagArticleSets[i];

    for (let j = i + 1; j < tagNames.length; j++) {
      const b = tagNames[j];
      const setB = tagArticleSets[j];

      const intersection = setA.intersection(setB).size;
      // union が 0 の場合を別に除かない。両方が空なら 0 / 0 が NaN になり、score > 0 で落ちるため
      const score = intersection / (setA.size + setB.size - intersection);

      if (score > 0) {
        neighbors[i].set(b, score);
        neighbors[j].set(a, score);
      }
    }
  }

  return new Map(tagNames.map((tag, i) => [tag, neighbors[i]]));
}
