import type { Post, TagIndex, TagSimilarityScores } from '@/types/source';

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
  const frequentTags = new Map(
    Array.from(docFrequency)
      .filter(([, frequency]) => frequency >= MIN_TAG_FREQUENCY)
      .map(([tag, frequency]) => [tag, { frequency, related: new Map<string, number>() }]),
  );

  for (const [tag, a] of frequentTags) {
    for (const [other, count] of coOccurrence.get(tag) ?? []) {
      const b = frequentTags.get(other);

      // 対は tag < other の向きだけ計算し、結果は両方向に書く。片方向ずつ計算しない。同点の並びが関連の書き込み順で決まり、順が変わるため
      if (!b || tag >= other || count < MIN_CO_OCCURRENCE) continue;

      const npmi = calculateNpmi(count, a.frequency, b.frequency, posts.length);

      if (npmi <= 0) continue;

      const rounded = Math.round(Math.min(1, npmi) * 10000) / 10000;

      a.related.set(other, rounded);
      b.related.set(tag, rounded);
    }
  }

  return new Map(Array.from(frequentTags, ([tag, { related }]) => [tag, related]));
}

/** 関連タグを、タグごとにスコアの降順で返す */
export function getRelatedTags(posts: Post[], tagsList: TagIndex): TagSimilarityScores {
  // 呼び出し側が sortedTags[タグ名] の真偽で判定する。{} だと constructor などのタグ名が Object.prototype に当たって真になる
  const sortedTags: TagSimilarityScores = Object.create(null);

  for (const [tag, related] of calculateRelations(posts, tagsList)) {
    if (related.size > 0) {
      sortedTags[tag] = Object.fromEntries(Array.from(related).sort(([, a], [, b]) => b - a));
    }
  }

  return sortedTags;
}
