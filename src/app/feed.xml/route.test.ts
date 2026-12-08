import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Post, PostSummary } from '@/types/source';

const posts: PostSummary[] = [
  {
    title: 'Hidden post',
    slug: 'hidden-post',
    date: '2026-01-02T00:00:00.000Z',
    tags: ['test'],
  },
  {
    title: 'Public post',
    slug: 'public-post',
    date: '2026-01-01T00:00:00.000Z',
    tags: ['test'],
  },
];

const fullPosts = new Map<string, Post>([
  [
    'hidden-post',
    {
      ...posts[0],
      content: '<p>Hidden</p>',
      noindex: true,
    },
  ],
  [
    'public-post',
    {
      ...posts[1],
      content: '<p>Public</p>',
    },
  ],
]);

function mockPostSource() {
  vi.doMock('@/lib/source/post', () => ({
    getPostBySlug: (slug: string) => fullPosts.get(slug) ?? null,
    getPostsListJson: () => posts,
  }));
}

describe('全体の RSS の route', () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock('@/lib/source/post');
  });

  it('全体 RSS には公開記事だけを含める', async () => {
    mockPostSource();

    const { GET } = await import('./route');
    const response = GET();
    const body = await response.text();

    expect(response.headers.get('content-type')).toContain('application/rss+xml');
    expect(body).toContain('<rss');
    expect(body).toContain('Public post');
    expect(body).toContain('https://b.0218.jp/feed.xml');
    expect(body).not.toContain('Hidden post');
  });

  it('公開記事がある場合、項目に公開日時と説明文と JPEG の画像を含める', async () => {
    mockPostSource();

    const { GET } = await import('./route');
    const body = await GET().text();

    const enclosure = body.match(/<enclosure [^>]*\/>/)?.[0];
    expect(body).toContain('<pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate>');
    expect(body).toContain('<description><![CDATA[Public]]></description>');
    expect(enclosure).toContain('url="https://b.0218.jp/images/ogp/public-post.jpg"');
    expect(enclosure).toContain('type="image/jpeg"');
  });
});
