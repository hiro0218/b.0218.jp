import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { PostSection } from './PostSection';

const posts = [{ slug: 'sample-post', title: 'サンプルの記事', date: '2026-02-28', tags: [] }];

test('見出しが無い場合、一覧の題名は h2 になる', () => {
  render(<PostSection posts={posts} />);

  expect(screen.getByRole('heading', { name: 'サンプルの記事' }).tagName).toBe('H2');
});

test('見出しがある場合、一覧の題名は次の段（h3）になる', () => {
  render(<PostSection heading="見出し" posts={posts} />);

  expect(screen.getByRole('heading', { name: 'サンプルの記事' }).tagName).toBe('H3');
});
