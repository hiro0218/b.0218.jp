import { afterEach, describe, expect, test, vi } from 'vitest';
import type { PostPopularityScores, PostSummary } from '@/types/source';

describe('getRecentPosts', () => {
  afterEach(() => {
    vi.doUnmock('@/lib/source/post');
    vi.resetModules();
  });

  test('date 降順の一覧から先頭6件を返す', async () => {
    const posts: PostSummary[] = Array.from({ length: 8 }, (_, index) => ({
      slug: `post-${index}`,
      title: `Post ${index}`,
      date: `2024-01-${String(8 - index).padStart(2, '0')}`,
      tags: [],
    }));
    vi.doMock('@/lib/source/post', () => ({
      getPostsListJson: (): PostSummary[] => posts,
    }));

    const { getRecentPosts } = await import('./list');
    expect(getRecentPosts().map((post) => post.slug)).toEqual([
      'post-0',
      'post-1',
      'post-2',
      'post-3',
      'post-4',
      'post-5',
    ]);
  });

  test('無視タグや noindex の記事がある場合、それらを除いて返す', async () => {
    const posts: PostSummary[] = [
      { slug: 'a', title: 'A', date: '2024-01-03', tags: ['React'] },
      { slug: 'b', title: 'B', date: '2024-01-02', tags: ['名探偵コナン'] },
      { slug: 'c', title: 'C', date: '2024-01-01', tags: [], noindex: true },
    ];
    vi.doMock('@/lib/source/post', () => ({
      getPostsListJson: (): PostSummary[] => posts,
    }));

    const { getRecentPosts } = await import('./list');
    expect(getRecentPosts().map((post) => post.slug)).toEqual(['a']);
  });
});

describe('getPopularPost', () => {
  afterEach(() => {
    vi.doUnmock('@/lib/post/derived');
    vi.doUnmock('@/lib/source/post');
    vi.resetModules();
  });

  test('恒久的に無視される記事スラッグを除外する', async () => {
    const scores: PostPopularityScores = {
      '20141105125846': { total: 100, hatena: 0 },
      'post-a': { total: 10, hatena: 5 },
    };
    vi.doMock('@/lib/post/derived', () => ({
      getPostsPopular: (): PostPopularityScores => scores,
    }));
    const posts: PostSummary[] = [
      { slug: '20141105125846', title: 'Ignored', date: '2024-01-01', tags: [] },
      { slug: 'post-a', title: 'A', date: '2024-01-02', tags: [] },
    ];
    vi.doMock('@/lib/source/post', () => ({
      getPostsListJson: (): PostSummary[] => posts,
    }));

    const { getPopularPost } = await import('./list');
    expect(getPopularPost(10).map((post) => post.slug)).toEqual(['post-a']);
  });

  test('displayLimit で件数を絞り込む', async () => {
    const scores: PostPopularityScores = {
      'post-a': { total: 10, hatena: 5 },
      'post-b': { total: 30, hatena: 10 },
    };
    vi.doMock('@/lib/post/derived', () => ({
      getPostsPopular: (): PostPopularityScores => scores,
    }));
    const posts: PostSummary[] = [
      { slug: 'post-a', title: 'A', date: '2024-01-01', tags: [] },
      { slug: 'post-b', title: 'B', date: '2024-01-02', tags: [] },
    ];
    vi.doMock('@/lib/source/post', () => ({
      getPostsListJson: (): PostSummary[] => posts,
    }));

    const { getPopularPost } = await import('./list');
    expect(getPopularPost(1).map((post) => post.slug)).toEqual(['post-b']);
  });

  test('本筋外タグの記事と noindex の記事がある場合、本筋外タグの記事だけを含めて返す', async () => {
    const scores: PostPopularityScores = {
      'post-a': { total: 30, hatena: 0 },
      'post-b': { total: 20, hatena: 0 },
      'post-c': { total: 10, hatena: 0 },
    };
    vi.doMock('@/lib/post/derived', () => ({
      getPostsPopular: (): PostPopularityScores => scores,
    }));
    const posts: PostSummary[] = [
      { slug: 'post-a', title: 'A', date: '2024-01-03', tags: ['名探偵コナン'] },
      { slug: 'post-b', title: 'B', date: '2024-01-02', tags: [], noindex: true },
      { slug: 'post-c', title: 'C', date: '2024-01-01', tags: ['React'] },
    ];
    vi.doMock('@/lib/source/post', () => ({
      getPostsListJson: (): PostSummary[] => posts,
    }));

    const { getPopularPost } = await import('./list');
    expect(getPopularPost(10).map((post) => post.slug)).toEqual(['post-a', 'post-c']);
  });
});
