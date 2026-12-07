import type { Post, TagIndex, TagSimilarityScores } from '@/types/source';
import * as Log from '~/build/shared/logger';

type TagCounts = Map<string, Map<string, number>>;

const MIN_CO_OCCURRENCE = 2; // 関連性を計算するための最小共起回数 (ノイズ除去)
const MIN_TAG_FREQUENCY = 3; // 関連性を計算するタグの最小出現記事数 (低頻度タグ除外)

function increment(counts: TagCounts, tag: string, other: string): void {
  const row = counts.get(tag) ?? new Map<string, number>();

  row.set(other, (row.get(other) ?? 0) + 1);
  counts.set(tag, row);
}

function countTags(posts: Post[], tagsList: TagIndex) {
  const docFrequency = new Map(Object.keys(tagsList).map((tag) => [tag, 0]));
  const coOccurrence: TagCounts = new Map();

  for (const post of posts) {
    const tags = Array.from(new Set(post.tags)).filter((tag) => docFrequency.has(tag));

    for (const [i, tag] of tags.entries()) {
      docFrequency.set(tag, (docFrequency.get(tag) ?? 0) + 1);

      for (const other of tags.slice(i + 1)) {
        increment(coOccurrence, tag, other);
        increment(coOccurrence, other, tag);
      }
    }
  }

  return { docFrequency, coOccurrence };
}

function calculateNpmi(count: number, frequency1: number, frequency2: number, totalPosts: number): number {
  // 全記事に共起すると -log(p) が 0 になり割れないため、NPMI の上限 1 を返す
  if (count === totalPosts) return 1;

  const invTotalPosts = 1 / totalPosts;
  const p1 = frequency1 * invTotalPosts;
  const p2 = frequency2 * invTotalPosts;
  const p12 = count * invTotalPosts;

  return Math.log(p12 / (p1 * p2)) / -Math.log(p12);
}

/** 出現が MIN_TAG_FREQUENCY 記事以上のタグの対ごとに、NPMI が正のものを双方向に持つ */
function calculateRelations(posts: Post[], tagsList: TagIndex): Map<string, Map<string, number>> {
  const { docFrequency, coOccurrence } = countTags(posts, tagsList);
  const frequentTags = new Map(Array.from(docFrequency).filter(([, frequency]) => frequency >= MIN_TAG_FREQUENCY));
  const relations = new Map(Array.from(frequentTags.keys(), (tag) => [tag, new Map<string, number>()]));

  for (const [tag, frequency] of frequentTags) {
    for (const [other, count] of coOccurrence.get(tag) ?? []) {
      const otherFrequency = frequentTags.get(other);

      // 対は tag < other の向きだけ計算し、結果は両方向に書く
      if (otherFrequency === undefined || tag >= other || count < MIN_CO_OCCURRENCE) continue;

      const npmi = calculateNpmi(count, frequency, otherFrequency, posts.length);

      if (npmi > 0) {
        const rounded = Math.round(Math.min(1, npmi) * 10000) / 10000;

        relations.get(tag)?.set(other, rounded);
        relations.get(other)?.set(tag, rounded);
      }
    }
  }

  return relations;
}

/**
 * 関連タグを取得する
 *
 * @param posts - 全記事リスト
 * @param tagsList - タグごとの記事リスト
 * @returns 計算・ソート済みのタグ関連度情報
 */
export function getRelatedTags(posts: Post[] | null, tagsList: TagIndex | null): TagSimilarityScores {
  if (!posts?.length) {
    Log.warn('getRelatedTags: Invalid posts array. Returning empty object.');
    return {};
  }

  if (!tagsList) {
    Log.warn('getRelatedTags: Invalid tagsList. Returning empty object.');
    return {};
  }

  // 呼び出し側が sortedTags[タグ名] の真偽で判定する。{} だと constructor などのタグ名が Object.prototype に当たって真になる
  const sortedTags: TagSimilarityScores = Object.create(null);

  for (const [tag, related] of calculateRelations(posts, tagsList)) {
    if (related.size === 0) continue;

    const sorted: Record<string, number> = Object.create(null);

    for (const [other, score] of Array.from(related).sort(([, a], [, b]) => b - a)) {
      sorted[other] = score;
    }
    sortedTags[tag] = sorted;
  }

  return sortedTags;
}
