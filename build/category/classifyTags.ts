import type { TagCategoryMap, TagCategoryName } from '@/types/source';

const DEFAULT_CATEGORY: TagCategoryName = 'other';

/**
 * カテゴリ判定用のシードタグ
 *
 * 各カテゴリの代表的なタグを定義し、LP クラスタとの親和度計算に使用する。
 * クラスタ内にシードタグが含まれる場合、そのカテゴリに即座に割り当てられる。
 * 含まれない場合は、クラスタ内タグとシードタグの Jaccard 類似度の平均で判定する。
 */
const CATEGORY_SEEDS: Record<TagCategoryName, ReadonlySet<string>> = {
  development: new Set([
    'JavaScript',
    'TypeScript',
    'React',
    'CSS',
    'PHP',
    'Node.js',
    'Vue.js',
    'Git',
    'C++',
    'Electron',
    'Eclipse',
    'シェルスクリプト',
  ]),
  technology: new Set(['Windows', 'macOS', 'Chrome', 'Firefox', 'Excel', 'Android']),
  other: new Set(['名探偵コナン', '雑記', 'レビュー', '考察']),
};

const CATEGORY_PRIORITY: readonly TagCategoryName[] = ['development', 'other', 'technology'];

/**
 * クラスタとカテゴリの親和度を計算する
 *
 * クラスタ内にシードタグが含まれる場合は Infinity を返す（即座に割り当て）。
 * 含まれない場合は、adjMap に存在するシードのみを対象に Jaccard スコア平均を返す。
 */
function clusterAffinity(
  cluster: string[],
  seeds: ReadonlySet<string>,
  adjMap: Map<string, Map<string, number>>,
): number {
  if (cluster.some((tag) => seeds.has(tag))) return Number.POSITIVE_INFINITY;

  // adjMap に存在するシードのみで計算（存在しないシードはスコアを減衰させない）
  const effectiveSeeds = [...seeds].filter((seed) => adjMap.has(seed));

  if (effectiveSeeds.length === 0) return 0;

  let totalAffinity = 0;
  for (const seed of effectiveSeeds) {
    for (const tag of cluster) {
      totalAffinity += adjMap.get(tag)?.get(seed) || 0;
    }
  }

  return totalAffinity / (cluster.length * effectiveSeeds.length);
}

/** 全カテゴリの親和度が 0 のクラスタは DEFAULT_CATEGORY に分類される。 */
export function classifyTags(clusters: string[][], adjMap: Map<string, Map<string, number>>): TagCategoryMap {
  const tagToCategory: TagCategoryMap = {};

  for (const cluster of clusters) {
    let bestCategory: TagCategoryName = DEFAULT_CATEGORY;
    let bestScore = 0;

    for (const category of CATEGORY_PRIORITY) {
      const score = clusterAffinity(cluster, CATEGORY_SEEDS[category], adjMap);
      if (score > bestScore) {
        bestScore = score;
        bestCategory = category;
      }
    }

    for (const tag of cluster) {
      tagToCategory[tag] = bestCategory;
    }
  }

  return tagToCategory;
}
