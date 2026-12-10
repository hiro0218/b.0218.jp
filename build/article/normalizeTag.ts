import { tagKey } from '@/lib/tag/key';
import type { Post } from '@/types/source';

/** 正規化キー（tagKey）から、最も出現回数が多い表記への Map を作る。同数なら先に出た表記を採る */
export function buildTagNormalizationMap(posts: Partial<Post>[]): Map<string, string> {
  const countsByKey = new Map<string, Map<string, number>>();

  for (const tag of posts.flatMap((post) => post.tags ?? [])) {
    const key = tagKey(tag);
    const counts = countsByKey.get(key) ?? new Map<string, number>();
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
    countsByKey.set(key, counts);
  }

  return new Map(
    [...countsByKey].map(([key, counts]) => [
      key,
      [...counts].reduce((best, current) => (current[1] > best[1] ? current : best))[0],
    ]),
  );
}

export function normalizeTags(tags: string[], normalizationMap: Map<string, string>): string[] {
  return tags.map((tag) => normalizationMap.get(tagKey(tag)) || tag);
}
