import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { PostSection } from './PostSection';

const posts = [{ slug: 'sample-post', title: 'サンプルの記事', date: '2026-02-28', tags: [] }];

test('見出しが無い場合、一覧の題名は headingLevel の既定（h2）になる', () => {
  render(<PostSection posts={posts} />);

  expect(screen.getByRole('heading', { name: 'サンプルの記事' }).tagName).toBe('H2');
});

test.each([
  ['h2', 'H3'],
  ['h4', 'H5'],
] as const)('見出しが %s の場合、一覧の題名は次の段（%s）になる', (headingLevel, expected) => {
  render(<PostSection heading="見出し" headingLevel={headingLevel} posts={posts} />);

  expect(screen.getByRole('heading', { name: 'サンプルの記事' }).tagName).toBe(expected);
});
