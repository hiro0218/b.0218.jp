import { getPostsPopular } from '@/lib/post/derived';
import { formatPostSummary } from '@/lib/post/summary';
import { getPostsListJson } from '@/lib/source/post';
import type { PostSummary } from '@/types/source';

const RECENT_POST_DISPLAY_LIMIT = 6;
const IGNORED_POPULAR_POST_SLUGS = new Set(['20141105125846', '20171223014544']);
const IGNORED_POST_TAGS = new Set(['名探偵コナン']);

export const isIgnoredPostTag = (tag: string): boolean => {
  return IGNORED_POST_TAGS.has(tag);
};

const getListedPosts = (): PostSummary[] => getPostsListJson().filter((post) => !post.noindex);

// getRecentPosts が複数の箇所から呼ばれるため、無視タグ判定込みの全記事フィルタをメモ化する。
// 他の派生キャッシュと同様 SSG はビルド時に一度しか呼ばないため結果は不変。
let filteredPostsCache: PostSummary[] | undefined;
const getFilteredPosts = (): PostSummary[] => {
  filteredPostsCache ??= getListedPosts().filter((post) => !post.tags.some(isIgnoredPostTag));
  return filteredPostsCache;
};

export const getPopularPost = (displayLimit: number): PostSummary[] => {
  // getFilteredPosts を使わない。定番記事には本筋外タグの記事も含める
  const posts = getListedPosts();
  const popularSlugs = Object.entries(getPostsPopular())
    .filter(([slug]) => !IGNORED_POPULAR_POST_SLUGS.has(slug))
    .sort(([, a], [, b]) => b.total - a.total)
    .map(([slug]) => slug);
  const postsMap = new Map(posts.map((post) => [post.slug, post]));

  return popularSlugs
    .map((slug) => postsMap.get(slug))
    .filter((post) => post !== undefined)
    .slice(0, displayLimit)
    .map(formatPostSummary);
};

/**
 * 新しい順に 6 件を返す。
 * 結果はメモ化しない。getFilteredPosts がメモ化済みで、ここで行うのは 6 件を取り出して整形する処理だけのため。
 */
export const getRecentPosts = (): PostSummary[] =>
  getFilteredPosts().slice(0, RECENT_POST_DISPLAY_LIMIT).map(formatPostSummary);
