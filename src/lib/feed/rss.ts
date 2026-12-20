import { Feed } from 'feed';
import { AUTHOR_NAME, SCREEN_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/constants';
import { getDescriptionText } from '@/lib/domain/json-ld';
import { getPostBySlug } from '@/lib/source/post';
import { getLastModifiedDate } from '@/lib/utils/date';
import { getOgpImage, getPermalink } from '@/lib/utils/url';
import type { PostSummary } from '@/types/source';

const RSS_CONTENT_TYPE = 'application/rss+xml; charset=utf-8';
const RSS_FEED_LIMIT = 30;

export function createPostsRssFeed({
  title = SITE_NAME,
  description = SITE_DESCRIPTION,
  id = SITE_URL,
  link = SITE_URL,
  feedUrl,
  posts,
}: {
  title?: string;
  description?: string;
  id?: string;
  link?: string;
  feedUrl: string;
  posts: PostSummary[];
}): string {
  // 配列のメソッドで絞らない。上限に達したあとの記事まで dist から読むため
  const feedPosts = posts
    .values()
    .map((summary) => getPostBySlug(summary.slug))
    .filter((post) => post !== null)
    .filter((post) => post.noindex !== true)
    .take(RSS_FEED_LIMIT)
    .toArray();
  const latestPost = feedPosts.at(0);
  const feed = new Feed({
    title,
    description,
    id,
    link,
    language: 'ja',
    image: SCREEN_IMAGE,
    copyright: `© ${AUTHOR_NAME}`,
    updated: latestPost ? new Date(getLastModifiedDate(latestPost.date, latestPost.updated)) : new Date(0),
    feedLinks: { rss: feedUrl },
    author: { name: AUTHOR_NAME, link: SITE_URL },
  });

  for (const post of feedPosts) {
    const permalink = getPermalink(post.slug);

    feed.addItem({
      title: post.title,
      description: getDescriptionText(post.content),
      id: post.slug,
      link: permalink,
      guid: permalink,
      date: new Date(post.date),
      // URL の文字列だけを渡さない。feed が拡張子をそのまま MIME type にし、登録の無い image/jpg になるため
      image: { url: getOgpImage(post.slug), type: 'image/jpeg' },
    });
  }

  return feed.rss2();
}

export function createRssResponse(feedXml: string): Response {
  return new Response(feedXml, {
    headers: {
      'Content-Type': RSS_CONTENT_TYPE,
    },
  });
}
