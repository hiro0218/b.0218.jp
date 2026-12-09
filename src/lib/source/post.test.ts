import { describe, expect, test, vi } from 'vitest';
import { getPostBySlug, getPostsListJson } from './post';

const { FIXTURE_SLUG } = vi.hoisted(() => ({ FIXTURE_SLUG: 'fixture-post' }));

// 実在する dist/posts から slug を取らず、readFileSync を差し替える。CI の単体テストの dist は dist:empty の空の fixture で、dist/posts が無いため
vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  const fixture = JSON.stringify({
    title: 'fixture',
    slug: FIXTURE_SLUG,
    date: '2026-01-01',
    tags: [],
    content: '',
  });

  return {
    ...actual,
    readFileSync: ((...args: Parameters<typeof actual.readFileSync>) =>
      String(args[0]).endsWith(`${FIXTURE_SLUG}.json`)
        ? fixture
        : actual.readFileSync(...args)) as typeof actual.readFileSync,
  };
});

describe('getPostBySlug', () => {
  test.each(['../escape'])('スラグパターンに合わない slug "%s" の場合、ファイルアクセスせずに null を返す', (slug) => {
    expect(getPostBySlug(slug)).toBeNull();
  });

  test('対応するファイルが無い slug の場合、null を返す', () => {
    expect(getPostBySlug('this-slug-does-not-exist')).toBeNull();
  });

  test('同じ slug で複数回呼び出した場合、同一参照を返す', () => {
    const first = getPostBySlug(FIXTURE_SLUG);

    expect(first).not.toBeNull();
    expect(getPostBySlug(FIXTURE_SLUG)).toBe(first);
  });
});

describe('getPostsListJson', () => {
  test('複数回呼び出した場合、同一参照を返す', () => {
    expect(getPostsListJson()).toBe(getPostsListJson());
  });
});
