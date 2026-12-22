import { describe, expect, it, vi } from 'vitest';
import type { PostSummary } from '@/types/source';
import { createPostsRssFeed } from './rss';

const post: PostSummary = {
  title: 'Post',
  slug: 'post',
  date: '2026-04-01T12:00:00.000Z',
  tags: ['test'],
};

const UPDATED_BY_SLUG: Record<string, string> = {
  'later-day': '2026-05-01T00:00:00.000Z',
  'later-same-day': '2026-04-01T23:00:00.000Z',
  'earlier-same-day': '2026-04-01T09:00:00.000Z',
  'earlier-day': '2026-03-01T00:00:00.000Z',
};

vi.mock('@/lib/source/post', () => ({
  getPostBySlug: (slug: string) => ({ ...post, slug, content: '<p>Post</p>', updated: UPDATED_BY_SLUG[slug] }),
}));

describe('createPostsRssFeed', () => {
  it.each([
    ['後の日の場合、更新日', 'later-day', 'Fri, 01 May 2026 00:00:00 GMT'],
    ['同じ日の後の時刻の場合、更新日', 'later-same-day', 'Wed, 01 Apr 2026 23:00:00 GMT'],
    ['同じ日の前の時刻の場合、公開日', 'earlier-same-day', 'Wed, 01 Apr 2026 12:00:00 GMT'],
    ['前の日の場合、公開日', 'earlier-day', 'Wed, 01 Apr 2026 12:00:00 GMT'],
  ])('先頭の記事の更新日が公開日より%sを lastBuildDate にする', (_, slug, expected) => {
    const xml = createPostsRssFeed({ feedUrl: 'https://b.0218.jp/feed.xml', posts: [{ ...post, slug }] });

    expect(xml).toContain(`<lastBuildDate>${expected}</lastBuildDate>`);
  });
});
