import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Post, PostSummary, TagCounts } from '@/types/source';

const hiddenPost: PostSummary = {
  title: 'Hidden post',
  slug: 'hidden-post',
  date: '2026-01-02T00:00:00.000Z',
  tags: ['test'],
};

const publicPost: PostSummary = {
  title: 'Public post',
  slug: 'public-post',
  date: '2026-01-01T00:00:00.000Z',
  updated: '2026-03-01T00:00:00.000Z',
  tags: ['test'],
};

const newerPublishedPost: PostSummary = {
  title: 'Newer published post',
  slug: 'newer-published-post',
  date: '2026-02-01T00:00:00.000Z',
  tags: ['test'],
};

const posts: PostSummary[] = [hiddenPost, newerPublishedPost, publicPost];

const fullPosts = new Map<string, Post>([
  [
    'hidden-post',
    {
      ...hiddenPost,
      content: '<p>Hidden</p>',
      noindex: true,
    },
  ],
  [
    'newer-published-post',
    {
      ...newerPublishedPost,
      content: '<p>Newer</p>',
    },
  ],
  [
    'public-post',
    {
      ...publicPost,
      content: '<p>Public</p>',
    },
  ],
]);

const tags: TagCounts[] = [
  { name: 'test', count: 12 },
  { name: 'few', count: 2 },
];

async function loadSitemap(summaries: PostSummary[] = posts) {
  const bySlug = new Map(
    summaries.map((summary) => [summary.slug, fullPosts.get(summary.slug) ?? { ...summary, content: '' }]),
  );
  vi.doMock('@/lib/source/post', () => ({
    getPostBySlug: (slug: string) => bySlug.get(slug) ?? null,
    getPostsListJson: () => summaries,
  }));
  vi.doMock('@/lib/source/tag', () => ({
    getTagsWithCount: () => tags,
  }));

  const { default: sitemap } = await import('./sitemap');
  return sitemap();
}

describe('sitemap', () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock('@/lib/source/post');
    vi.doUnmock('@/lib/source/tag');
  });

  it('noindex の記事を URL と更新日計算から除外する', async () => {
    const result = await loadSitemap();
    const urls = result.map((entry) => entry.url);

    expect(urls).toContain('https://b.0218.jp/public-post.html');
    expect(urls).toContain('https://b.0218.jp/newer-published-post.html');
    expect(urls).not.toContain('https://b.0218.jp/hidden-post.html');
    expect(result.find((entry) => entry.url === 'https://b.0218.jp/')?.lastModified).toBe(publicPost.updated);
    expect(result.find((entry) => entry.url === 'https://b.0218.jp/tags/test')?.lastModified).toBe(publicPost.updated);
  });

  it.each([
    ['前の日の場合、公開日', '2026-03-01T12:00:00.000Z', 'date'],
    ['同じ日の前の時刻の場合、公開日', '2026-04-01T09:00:00.000Z', 'date'],
    ['同じ日の後の時刻の場合、更新日', '2026-04-01T23:00:00.000Z', 'updated'],
  ] as const)('更新日が公開日より%sを記事とトップとタグの lastModified に使う', async (_, updated, expected) => {
    const post = {
      title: 'Post',
      slug: 'post',
      date: '2026-04-01T12:00:00.000Z',
      updated,
      tags: ['test'],
    } satisfies PostSummary;

    const result = await loadSitemap([post]);

    for (const url of ['/post.html', '/', '/tags/test']) {
      expect(result.find((entry) => entry.url === `https://b.0218.jp${url}`)?.lastModified).toBe(post[expected]);
    }
  });

  it('タグ別ページの無いタグの場合、sitemap に含めない', async () => {
    const result = await loadSitemap();

    expect(result.map((entry) => entry.url)).not.toContain('https://b.0218.jp/tags/few');
  });

  it('タグの 2 ページ目以降を sitemap に含める', async () => {
    const result = await loadSitemap();
    const urls = result.map((entry) => entry.url);

    expect(urls).toContain('https://b.0218.jp/tags/test');
    expect(urls).toContain('https://b.0218.jp/tags/test/2');
    expect(result.find((entry) => entry.url === 'https://b.0218.jp/tags/test/2')?.lastModified).toBe(
      publicPost.updated,
    );
  });
});
