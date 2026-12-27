import { cache } from 'react';
import { getDateAndUpdatedToSimpleFormat } from '@/lib/post/date';
import { getPostsPopular, getSimilarPosts as getSimilarPostsIndex } from '@/lib/post/derived';
import { getRecentPosts } from '@/lib/post/list';
import { formatPostSummary } from '@/lib/post/summary';
import { getPostBySlug, getPostsListJson } from '@/lib/source/post';
import { getTagsJson, getTagsWithCount } from '@/lib/source/tag';
import { getSimilarTag } from '@/lib/tag/derived';
import { isRoutableTagCount } from '@/lib/tag/routing';
import { getModifiedDate } from '@/lib/utils/date';
import type { ArticleSummary, PopularityDetail, Post } from '@/types/source';

const LIMIT_TAG_LIST = 10;
// 4 件にしない。カードは幅によって 1〜3 列に並び、4 件だと 3 列で 1 枚だけ次の行に余るため。6 件はどの列数でも割り切れる
const RELATED_POSTS_LIMIT = 6;
const HTML_SUFFIX_PATTERN = /\.html$/;

type PostPageTag = {
  name: string;
  count: number;
  isNavigable: boolean;
};

type PostPagePost = Omit<Post, 'date' | 'updated'> & {
  date: string;
  updated?: string;
  tagsWithCount: PostPageTag[];
  meta: {
    publishedTime: string;
    modifiedTime?: string;
  };
};

interface PostPageData {
  post: PostPagePost;
  similarPost: ArticleSummary[];
  similarTags: PostPageTag[];
  recentPosts: ArticleSummary[];
  sameTagPosts: ArticleSummary[];
  /** 「同じタグの記事」の区画に使うタグ。記事のタグを件数の多い順に見て、上の区画に出していない記事を持つ最初のタグ */
  mostPopularTag?: PostPageTag;
  popularity?: PopularityDetail;
}

const postsList = getPostsListJson();
// 関連記事・同タグ記事の候補から noindex 投稿 (サンプル記事等) を除く。
// 表示中の記事自体は getPostBySlug 経由で別途取得するため、ここでの除外の影響を受けない。
const postsBySlug = new Map(postsList.filter((post) => !post.noindex).map((post) => [post.slug, post]));
const tagsIndex = getTagsJson();
const tagsWithCount = getTagsWithCount();
const tagsWithCountByName = new Map(tagsWithCount.map((tag) => [tag.name, tag]));
const similarPostsIndex = getSimilarPostsIndex();
const similarTagsIndex = getSimilarTag();
const popularityScores = getPostsPopular();

function getPostSummariesByTag(tag: string, excludedSlugs: ReadonlySet<string>): ArticleSummary[] {
  // 配列のメソッドでつながない。そのタグの全 slug を走査して中間配列を作らず、上限の件数で止めるため
  return (tagsIndex[tag] ?? [])
    .values()
    .filter((slug) => !excludedSlugs.has(slug))
    .map((slug) => postsBySlug.get(slug))
    .filter((post) => post !== undefined)
    .take(RELATED_POSTS_LIMIT)
    .map(formatPostSummary)
    .toArray();
}

function getSimilarTags(tag: string | undefined): PostPageTag[] {
  if (!tag) return [];

  return Object.keys(similarTagsIndex[tag] ?? {})
    .map((name) => ({ name, count: tagsIndex[name]?.length ?? 0, isNavigable: true }))
    .filter((similarTag) => isRoutableTagCount(similarTag.count))
    .toSorted((a, b) => b.count - a.count)
    .slice(0, LIMIT_TAG_LIST);
}

/**
 * 記事の下に並べる 3 区画（関連記事 → 同じタグの記事 → 最新記事）の記事を返す。
 * 表示中の記事と、上の区画に出した記事を、下の区画に出さない。同じ記事が並ぶと、読み手が次に進める先が減るため。
 */
function getFooterPosts(slug: string, firstTag: string | undefined, postTags: PostPageTag[]) {
  const shownSlugs = new Set([slug]);
  const show = (posts: ArticleSummary[]): ArticleSummary[] => {
    for (const post of posts) shownSlugs.add(post.slug);
    return posts;
  };

  const indexedSimilarPosts = Object.keys(similarPostsIndex[slug] ?? {})
    .map((postSlug) => postsBySlug.get(postSlug))
    .filter((similar) => similar !== undefined)
    .map(formatPostSummary);
  // 類似記事が無いときは、先頭のタグの記事で補う
  const similarPost = show(
    indexedSimilarPosts.length > 0 || !firstTag ? indexedSimilarPosts : getPostSummariesByTag(firstTag, shownSlugs),
  );
  // 件数が最多のタグだけで決めない。その記事を関連記事が使い切ると区画ごと消えるので、次に多いタグで補う。
  // 同点のときは先に出てくるタグを選ぶ（toSorted は安定ソート）
  const sameTag = postTags
    .toSorted((a, b) => b.count - a.count)
    .values()
    .map((postTag) => ({ tag: postTag, posts: getPostSummariesByTag(postTag.name, shownSlugs) }))
    .find(({ posts }) => posts.length > 0);
  const sameTagPosts = show(sameTag?.posts ?? []);

  // 同じタグの記事が無いときは、タグへの導線も出さない
  return { similarPost, sameTagPosts, mostPopularTag: sameTag?.tag, recentPosts: getRecentPosts(shownSlugs) };
}

export const getPostPageData = cache((slug: string): PostPageData | null => {
  const normalizedSlug = slug.replace(HTML_SUFFIX_PATTERN, '');
  const post = getPostBySlug(normalizedSlug);

  if (post === null) {
    return null;
  }

  const postTags = post.tags
    .map((tag) => tagsWithCountByName.get(tag))
    .filter((tag) => tag !== undefined)
    .map((tag) => ({ ...tag, isNavigable: isRoutableTagCount(tag.count) }));
  const [tag] = post.tags;
  const { similarPost, sameTagPosts, mostPopularTag, recentPosts } = getFooterPosts(normalizedSlug, tag, postTags);

  const modifiedTime = getModifiedDate(post.date, post.updated);

  return {
    post: {
      ...post,
      ...getDateAndUpdatedToSimpleFormat(post.date, post.updated),
      tagsWithCount: postTags,
      meta: {
        publishedTime: post.date,
        ...(modifiedTime && { modifiedTime }),
      },
    },
    similarPost,
    similarTags: getSimilarTags(tag),
    recentPosts,
    sameTagPosts,
    mostPopularTag,
    popularity: popularityScores[normalizedSlug],
  } satisfies PostPageData;
});
