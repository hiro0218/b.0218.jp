import type { Tokenizer } from 'kuromojin';
import { normalizeSearchToken, type SearchDataItem, type SearchIndex } from '@/lib/search';
import type { PostSummary } from '@/types/source';
import { tokenizeMeaningfulText } from '../shared/morphology';

/**
 * 転置インデックスと検索用データを一括生成する
 *
 * 転置インデックスの値は、そのトークンを含む記事の searchData の添字。
 * トークン化は記事ごとに 1 回だけ行い、両方の生成に使う。
 */
export function generateSearchIndex(
  posts: PostSummary[],
  tokenizer: Tokenizer,
): { invertedIndex: SearchIndex; searchData: SearchDataItem[] } {
  // `{}` に直接積まない。`constructor` などの語が Object.prototype の値に当たり、その記事が検索から落ちるため
  const invertedIndex = new Map<string, number[]>();
  const searchData: SearchDataItem[] = [];

  for (const post of posts) {
    if (!post.slug || post.noindex) continue;

    const tokens = tokenizeMeaningfulText([post.title, ...post.tags].join(' '), tokenizer);
    const indexKeys = new Set([...tokens, ...post.tags].map(normalizeSearchToken).filter((key) => key.length > 0));

    for (const key of indexKeys) {
      // 投稿リストを複製しない。語ごとに記事数の 2 乗の複製が起きるため
      const itemIds = invertedIndex.get(key) ?? [];

      itemIds.push(searchData.length);
      invertedIndex.set(key, itemIds);
    }
    searchData.push({ slug: post.slug, title: post.title, tags: post.tags });
  }

  return { invertedIndex: Object.fromEntries(invertedIndex), searchData };
}
