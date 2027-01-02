import { expect, test, vi } from 'vitest';
import type { PostSummary, TagIndex } from '@/types/source';
import { getTagPosts } from './tagPosts';

vi.mock('@/lib/source/post', () => ({
  getPostsListJson: (): PostSummary[] => [
    { slug: 'a', title: 'A', date: '2024-01-02T00:00:00+09:00', tags: ['CSS', 'HTML'] },
    { slug: 'hidden', title: 'Hidden', date: '2024-01-01T00:00:00+09:00', tags: ['CSS'], noindex: true },
  ],
}));
vi.mock('@/lib/source/tag', () => ({ getTagsJson: (): TagIndex => ({ CSS: ['a', 'hidden'] }) }));

test('タグを持つ記事がある場合、noindex を除き、記事の全部のタグと表示用の日付を付けて返す', () => {
  expect(getTagPosts('CSS')).toEqual([{ slug: 'a', title: 'A', date: '2024/01/02', tags: ['CSS', 'HTML'] }]);
});

test('存在しないタグの場合、null を返す', () => {
  expect(getTagPosts('missing')).toBeNull();
});
