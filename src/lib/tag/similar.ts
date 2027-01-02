import { getSimilarTag } from '@/lib/tag/derived';
import { getRoutableTags } from '@/lib/tag/routing';

const LIMIT_SIMILAR_TAGS = 10;

// タグページとして存在する（閲覧可能な）タグとその記事数。getRoutableTags() は
// TAG_VIEW_LIMIT 以上のタグのみを既に絞り込んでキャッシュ済みなので、ここでは
// 生のタグ→記事索引を読み直さず参照するだけにする。
const routableTagCounts = new Map(getRoutableTags().map((tag) => [tag.name, tag.count]));
const similarTagsIndex = getSimilarTag();

export function getSimilarTags(tag: string): { name: string; count: number; isNavigable: boolean }[] {
  return Object.keys(similarTagsIndex[tag] ?? {})
    .flatMap((name) => {
      const count = routableTagCounts.get(name);
      return count === undefined ? [] : [{ name, count, isNavigable: true }];
    })
    .toSorted((a, b) => b.count - a.count)
    .slice(0, LIMIT_SIMILAR_TAGS);
}
