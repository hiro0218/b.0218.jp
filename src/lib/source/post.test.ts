import { describe, expect, test } from 'vitest';
import { getPostBySlug, getPostSlugs, getPostsListJson } from './post';

describe('getPostBySlug', () => {
  test.each(['../escape'])('スラグパターンに合わない slug "%s" の場合、ファイルアクセスせずに null を返す', (slug) => {
    expect(getPostBySlug(slug)).toBeNull();
  });

  test('対応するファイルが無い slug の場合、null を返す', () => {
    expect(getPostBySlug('this-slug-does-not-exist')).toBeNull();
  });

  test('同じ slug で複数回呼び出した場合、同一参照を返す', () => {
    const [slug] = getPostSlugs();

    const first = getPostBySlug(slug);

    expect(first).not.toBeNull();
    expect(getPostBySlug(slug)).toBe(first);
  });
});

describe('getPostsListJson', () => {
  test('複数回呼び出した場合、同一参照を返す', () => {
    expect(getPostsListJson()).toBe(getPostsListJson());
  });
});
