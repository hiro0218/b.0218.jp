import { getPostsPopular } from '@/lib/post/derived';
import { formatPostSummary } from '@/lib/post/summary';
import { getPostsListJson } from '@/lib/source/post';
import type { PostSummary } from '@/types/source';

const RECENT_POST_DISPLAY_LIMIT = 6;
const IGNORED_POPULAR_POST_SLUGS = new Set(['20141105125846', '20171223014544']);
const IGNORED_POST_TAGS = new Set(['名探偵コナン']);

// getPostsPopular() 自体は dist 側でキャッシュ済みだが、そこから作る人気度降順の
// slug 配列は list.ts 独自の派生計算のため、呼び出しのたびに再ソートしないようここでメモ化する。
let popularSlugsCache: string[] | undefined;

export const isIgnoredPostTag = (tag: string): boolean => {
  return IGNORED_POST_TAGS.has(tag);
};

// トップページ (filteredPosts) と getRecentPosts の両方から呼ばれ、
// その都度無視タグ判定込みで全記事を再フィルタしていたためメモ化する。
// 他の派生キャッシュと同様 SSG はビルド時に一度しか呼ばないため結果は不変。
let filteredPostsCache: PostSummary[] | undefined;
export const getFilteredPosts = (): PostSummary[] => {
  filteredPostsCache ??= getPostsListJson().filter((post) => !post.noindex && !post.tags.some(isIgnoredPostTag));
  return filteredPostsCache;
};

export const getPopularPost = (posts: PostSummary[], displayLimit: number): PostSummary[] => {
  popularSlugsCache ??= Object.entries(getPostsPopular())
    .filter(([slug]) => !IGNORED_POPULAR_POST_SLUGS.has(slug))
    .sort(([, a], [, b]) => b.total - a.total)
    .map(([slug]) => slug);
  const postsMap = new Map(posts.map((post) => [post.slug, post]));

  return popularSlugsCache
    .map((slug) => postsMap.get(slug))
    .filter((post) => post !== undefined)
    .slice(0, displayLimit)
    .map(formatPostSummary);
};

const NO_EXCLUDED_SLUGS: ReadonlySet<string> = new Set();

/**
 * 新しい順に 6 件を返す。excludedSlugs の記事は、件数を切る前に除く。切った後に除くと、除いた数だけ件数が減るため。
 * 結果はメモ化しない。getFilteredPosts がメモ化済みで、ここで行うのは 6 件を取り出して整形する処理だけのため。
 */
export const getRecentPosts = (excludedSlugs: ReadonlySet<string> = NO_EXCLUDED_SLUGS): PostSummary[] =>
  getFilteredPosts()
    .values()
    .filter((post) => !excludedSlugs.has(post.slug))
    .take(RECENT_POST_DISPLAY_LIMIT)
    .map(formatPostSummary)
    .toArray();
