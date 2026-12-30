import { describe, expect, it, vi } from 'vitest';
import type {
  ArticleSummary,
  PopularityDetail,
  Post,
  PostPopularityScores,
  PostSimilarityIndex,
  PostSummary,
  TagCounts,
  TagIndex,
  TagSimilarityScores,
} from '@/types/source';

const POST_WITH_SIMILAR: Post = {
  slug: 'post-with-similar',
  title: 'Post With Similar',
  date: '2024-01-01',
  content: '<p>body</p>',
  tags: ['react'],
};

const POST_WITHOUT_SIMILAR: Post = {
  slug: 'post-without-similar',
  title: 'Post Without Similar',
  date: '2024-01-02',
  content: '<p>body</p>',
  tags: ['rust'],
};

const POST_MULTI_TAG: Post = {
  slug: 'post-multi-tag',
  title: 'Post Multi Tag',
  date: '2024-01-03',
  content: '<p>body</p>',
  tags: ['go', 'react', 'rust'],
};

const POST_LONELY_TAG: Post = {
  slug: 'post-lonely-tag',
  title: 'Post Lonely Tag',
  date: '2024-01-04',
  content: '<p>body</p>',
  tags: ['onlytag'],
};

const POST_WITH_UPDATED: Post = {
  slug: 'post-with-updated',
  title: 'Post With Updated',
  date: '2024-01-05',
  updated: '2024-02-01',
  content: '<p>body</p>',
  tags: ['react'],
};

const POST_UPDATED_BEFORE_DATE: Post = {
  slug: 'post-updated-before-date',
  title: 'Post Updated Before Date',
  date: '2024-02-01',
  updated: '2024-01-05',
  content: '<p>body</p>',
  tags: ['react'],
};

const POST_UPDATED_LATER_SAME_DAY: Post = {
  slug: 'post-updated-later-same-day',
  title: 'Post Updated Later Same Day',
  date: '2024-02-01T12:00:00.000Z',
  updated: '2024-02-01T23:00:00.000Z',
  content: '<p>body</p>',
  tags: ['react'],
};

const POST_TAG_USED_UP: Post = {
  slug: 'post-tag-used-up',
  title: 'Post Tag Used Up',
  date: '2024-01-10',
  content: '<p>body</p>',
  tags: ['alpha', 'beta'],
};

const POSTS_BY_SLUG: Record<string, Post> = {
  [POST_TAG_USED_UP.slug]: POST_TAG_USED_UP,
  [POST_UPDATED_BEFORE_DATE.slug]: POST_UPDATED_BEFORE_DATE,
  [POST_UPDATED_LATER_SAME_DAY.slug]: POST_UPDATED_LATER_SAME_DAY,
  [POST_WITH_SIMILAR.slug]: POST_WITH_SIMILAR,
  [POST_WITHOUT_SIMILAR.slug]: POST_WITHOUT_SIMILAR,
  [POST_MULTI_TAG.slug]: POST_MULTI_TAG,
  [POST_LONELY_TAG.slug]: POST_LONELY_TAG,
  [POST_WITH_UPDATED.slug]: POST_WITH_UPDATED,
};

const POSTS_LIST: PostSummary[] = [
  { slug: 'post-with-similar', title: 'Post With Similar', date: '2024-01-01', tags: ['react'] },
  { slug: 'post-without-similar', title: 'Post Without Similar', date: '2024-01-02', tags: ['rust'] },
  { slug: 'post-multi-tag', title: 'Post Multi Tag', date: '2024-01-03', tags: ['go', 'react', 'rust'] },
  { slug: 'related-by-similarity', title: 'Related Similar', date: '2024-01-05', tags: ['react'] },
  { slug: 'rust-mate-1', title: 'Rust Mate 1', date: '2024-01-06', tags: ['rust'] },
  { slug: 'rust-mate-2', title: 'Rust Mate 2', date: '2024-01-07', tags: ['rust'] },
  { slug: 'react-mate-1', title: 'React Mate 1', date: '2024-01-08', tags: ['react'] },
  { slug: 'react-mate-2', title: 'React Mate 2', date: '2024-01-09', tags: ['react'] },
  { slug: 'post-lonely-tag', title: 'Post Lonely Tag', date: '2024-01-04', tags: ['onlytag'] },
  { slug: 'post-with-updated', title: 'Post With Updated', date: '2024-01-05', updated: '2024-02-01', tags: ['react'] },
  { slug: 'post-tag-used-up', title: 'Post Tag Used Up', date: '2024-01-10', tags: ['alpha', 'beta'] },
  { slug: 'alpha-mate-1', title: 'Alpha Mate 1', date: '2024-01-11', tags: ['alpha'] },
  { slug: 'alpha-mate-2', title: 'Alpha Mate 2', date: '2024-01-12', tags: ['alpha'] },
  { slug: 'beta-mate', title: 'Beta Mate', date: '2024-01-13', tags: ['beta'] },
];

const TAGS_INDEX: TagIndex = {
  react: ['post-with-similar', 'post-multi-tag', 'related-by-similarity', 'react-mate-1', 'react-mate-2'],
  rust: ['post-without-similar', 'post-multi-tag', 'rust-mate-1', 'rust-mate-2'],
  go: ['post-multi-tag'],
  onlytag: ['post-lonely-tag'],
  alpha: ['post-tag-used-up', 'alpha-mate-1', 'alpha-mate-2'],
  beta: ['post-tag-used-up', 'beta-mate'],
};

const TAGS_WITH_COUNT: TagCounts[] = [
  { name: 'react', count: 5 },
  { name: 'rust', count: 4 },
  { name: 'go', count: 1 },
  { name: 'onlytag', count: 1 },
  { name: 'alpha', count: 3 },
  { name: 'beta', count: 2 },
];

const SIMILAR_POSTS_INDEX: PostSimilarityIndex = {
  'post-with-similar': { 'related-by-similarity': 0.9 },
  'post-with-updated': { 'related-by-similarity': 0.7 },
};

const SIMILAR_TAGS_INDEX: TagSimilarityScores = {
  react: { rust: 0.8, go: 0.5 },
};

const POPULARITY_SCORES: PostPopularityScores = {
  'post-with-similar': { total: 100, ga: 80, hatena: 20 } satisfies PopularityDetail,
};

const RECENT_POSTS: ArticleSummary[] = [
  { title: 'Post Lonely Tag', slug: 'post-lonely-tag', date: '2024/01/04', tags: ['onlytag'] },
  { title: 'Recent', slug: 'recent-1', date: '2024/02/02', tags: ['x'] },
];

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return { ...actual, cache: <T>(fn: T): T => fn };
});

vi.mock('@/lib/source/post', () => ({
  getPostBySlug: vi.fn((slug: string) => POSTS_BY_SLUG[slug] ?? null),
  getPostsListJson: () => POSTS_LIST,
}));

vi.mock('@/lib/source/tag', () => ({
  getTagsJson: () => TAGS_INDEX,
  getTagsWithCount: () => TAGS_WITH_COUNT,
}));

vi.mock('@/lib/post/derived', () => ({
  getPostsPopular: () => POPULARITY_SCORES,
  getSimilarPosts: () => SIMILAR_POSTS_INDEX,
}));

vi.mock('@/lib/tag/derived', () => ({
  getSimilarTag: () => SIMILAR_TAGS_INDEX,
  getTagCategoriesJson: () => ({}),
}));

vi.mock('@/lib/post/list', () => ({
  getRecentPosts: () => RECENT_POSTS,
}));

const { getBlogPostingStructured } = await import('@/lib/domain/json-ld');
const { getPostPageData } = await import('./getPostPageData');

describe('getPostPageData', () => {
  it('post が存在しない場合、null を返す', () => {
    expect(getPostPageData('missing')).toBeNull();
  });

  it('.html 拡張子を正規化して post を取得する', () => {
    const data = getPostPageData(`${POST_WITH_SIMILAR.slug}.html`);

    expect(data?.post.slug).toBe(POST_WITH_SIMILAR.slug);
  });

  it('date と updated に時刻がある場合、構造化データに時刻を残す', () => {
    const { date, updated } = POST_UPDATED_LATER_SAME_DAY;

    const data = getPostPageData(POST_UPDATED_LATER_SAME_DAY.slug);

    expect(data && getBlogPostingStructured(data.post)).toMatchObject({ datePublished: date, dateModified: updated });
  });

  it('updated が date より後の場合、meta に公開日と更新日を入れる', () => {
    const data = getPostPageData(POST_WITH_UPDATED.slug);

    expect(data?.post.meta).toEqual({ publishedTime: '2024-01-05', modifiedTime: '2024-02-01' });
  });

  it('updated が date と同じ日の後の時刻の場合、meta の modifiedTime に updated を入れる', () => {
    const data = getPostPageData(POST_UPDATED_LATER_SAME_DAY.slug);

    expect(data?.post.meta.modifiedTime).toBe(POST_UPDATED_LATER_SAME_DAY.updated);
  });

  it('updated が date より前の場合、meta に modifiedTime を入れない', () => {
    const data = getPostPageData(POST_UPDATED_BEFORE_DATE.slug);

    expect(data?.post.meta).toEqual({ publishedTime: '2024-02-01' });
  });

  it('tags は count >= TAG_VIEW_LIMIT のとき isNavigable=true になる', () => {
    const data = getPostPageData(POST_MULTI_TAG.slug);

    expect(data?.post.tagsWithCount).toEqual([
      { name: 'go', count: 1, isNavigable: false },
      { name: 'react', count: 5, isNavigable: true },
      { name: 'rust', count: 4, isNavigable: true },
    ]);
  });

  it('類似記事インデックスに entry がある場合、その slug 群を similarPost として返す', () => {
    const data = getPostPageData(POST_WITH_SIMILAR.slug);

    expect(data?.similarPost.map((post) => post.slug)).toEqual(['related-by-similarity']);
  });

  it('類似記事インデックスに entry が無い場合、先頭タグの他記事で補完する', () => {
    const data = getPostPageData(POST_WITHOUT_SIMILAR.slug);

    const slugs = data?.similarPost.map((post) => post.slug) ?? [];
    expect(slugs).not.toContain(POST_WITHOUT_SIMILAR.slug);
    expect(slugs).toEqual(expect.arrayContaining(['post-multi-tag', 'rust-mate-1', 'rust-mate-2']));
  });

  it('similarTags は count >= TAG_VIEW_LIMIT のタグだけを count 降順で返す', () => {
    const data = getPostPageData(POST_WITH_SIMILAR.slug);

    expect(data?.similarTags).toEqual([{ name: 'rust', count: 4, isNavigable: true }]);
  });

  it('mostPopularTag は post の tags の中で count が最大のタグを選ぶ', () => {
    const data = getPostPageData(POST_MULTI_TAG.slug);

    expect(data?.mostPopularTag).toEqual({ name: 'react', count: 5, isNavigable: true });
    expect(data?.sameTagPosts.map((post) => post.slug)).not.toContain(POST_MULTI_TAG.slug);
  });

  it('同じタグの記事が関連記事にもある場合、sameTagPosts から除く', () => {
    const data = getPostPageData(POST_WITH_SIMILAR.slug);

    expect(data?.similarPost.map((post) => post.slug)).toEqual(['related-by-similarity']);
    expect(data?.sameTagPosts.map((post) => post.slug)).toEqual(['post-multi-tag', 'react-mate-1', 'react-mate-2']);
  });

  it('類似記事を先頭タグの記事で補った場合、同じ記事を sameTagPosts に重ねて出さない', () => {
    const data = getPostPageData(POST_WITHOUT_SIMILAR.slug);

    const similarSlugs = data?.similarPost.map((post) => post.slug) ?? [];
    const sameTagSlugs = data?.sameTagPosts.map((post) => post.slug) ?? [];
    expect(similarSlugs.length).toBeGreaterThan(0);
    expect(sameTagSlugs.filter((slug) => similarSlugs.includes(slug))).toEqual([]);
  });

  it('count が最大のタグの記事を関連記事が使い切った場合、次に count が大きいタグの記事を sameTagPosts に出す', () => {
    const data = getPostPageData(POST_TAG_USED_UP.slug);

    expect(data?.similarPost.map((post) => post.slug)).toEqual(['alpha-mate-1', 'alpha-mate-2']);
    // beta にはタグページが無い（count が TAG_VIEW_LIMIT 未満）
    expect(data?.mostPopularTag).toEqual({ name: 'beta', count: 2, isNavigable: false });
    expect(data?.sameTagPosts.map((post) => post.slug)).toEqual(['beta-mate']);
  });

  it('mostPopularTag の同タグ記事が自分のみの場合、mostPopularTag は undefined となり sameTagPosts は空になる', () => {
    const data = getPostPageData(POST_LONELY_TAG.slug);

    expect(data?.mostPopularTag).toBeUndefined();
    expect(data?.sameTagPosts).toEqual([]);
  });

  it('関連記事・関連タグ・同じタグの記事がどれも無い場合、表示中の記事を除いた最新記事を fallbackPosts に出す', () => {
    const data = getPostPageData(POST_LONELY_TAG.slug);

    expect(data?.similarPost).toEqual([]);
    expect(data?.similarTags).toEqual([]);
    expect(data?.fallbackPosts.map((post) => post.slug)).toEqual(['recent-1']);
  });

  it('関連記事がある場合、fallbackPosts は空になる', () => {
    const data = getPostPageData(POST_WITH_SIMILAR.slug);

    expect(data?.fallbackPosts).toEqual([]);
  });
});
