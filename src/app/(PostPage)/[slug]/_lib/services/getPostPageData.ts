import { cache } from 'react';
import { TAG_VIEW_LIMIT } from '@/constants';
import { getDateAndUpdatedToSimpleFormat } from '@/lib/post/date';
import { getPostsPopular, getSimilarPosts as getSimilarPostsIndex } from '@/lib/post/derived';
import { getRecentPosts } from '@/lib/post/list';
import { formatPostSummary } from '@/lib/post/summary';
import { getPostBySlug, getPostsListJson } from '@/lib/source/post';
import { getTagsJson, getTagsWithCount } from '@/lib/source/tag';
import { getSimilarTag } from '@/lib/tag/derived';
import { getModifiedDate } from '@/lib/utils/date';
import type { ArticleSummary, PopularityDetail, Post } from '@/types/source';

const LIMIT_TAG_LIST = 10;
const RELATED_POSTS_LIMIT = 4;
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
  mostPopularTag?: { name: string; count: number };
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

function getPostSummariesByTag(tag: string, excludeSlug: string): ArticleSummary[] {
  // 配列のメソッドでつながない。そのタグの全 slug を走査して中間配列を作らず、上限の件数で止めるため
  return (tagsIndex[tag] ?? [])
    .values()
    .filter((slug) => slug !== excludeSlug)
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
    .filter((similarTag) => similarTag.count >= TAG_VIEW_LIMIT)
    .toSorted((a, b) => b.count - a.count)
    .slice(0, LIMIT_TAG_LIST);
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
    .map((tag) => ({ ...tag, isNavigable: tag.count >= TAG_VIEW_LIMIT }));
  const [tag] = post.tags;
  const similarPost = Object.keys(similarPostsIndex[normalizedSlug] ?? {})
    .map((postSlug) => postsBySlug.get(postSlug))
    .filter((similar) => similar !== undefined)
    .map(formatPostSummary);
  // 同点のときは先に出てくるタグを選ぶ
  const mostPopularTag = postTags.reduce<PostPageTag | undefined>(
    (max, postTag) => (max && max.count >= postTag.count ? max : postTag),
    undefined,
  );
  const sameTagPosts = mostPopularTag ? getPostSummariesByTag(mostPopularTag.name, normalizedSlug) : [];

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
    // 類似記事が無いときは、先頭のタグの記事で補う
    similarPost: similarPost.length > 0 || !tag ? similarPost : getPostSummariesByTag(tag, normalizedSlug),
    similarTags: getSimilarTags(tag),
    recentPosts: getRecentPosts(),
    sameTagPosts,
    // 同じタグの記事が無いときは、タグへの導線も出さない
    mostPopularTag: sameTagPosts.length > 0 ? mostPopularTag : undefined,
    popularity: popularityScores[normalizedSlug],
  } satisfies PostPageData;
});
