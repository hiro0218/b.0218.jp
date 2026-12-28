import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { PostTimeline } from './PostTimeline';

const posts = [{ slug: 'sample-post', title: 'サンプルの記事', date: '2026/02/28' }];

test('表示用の日付を受けた場合、time 要素の dateTime を YYYY-MM-DD にする', () => {
  render(<PostTimeline posts={posts} />);

  expect(screen.getByText('2026/02/28').getAttribute('datetime')).toBe('2026-02-28');
});

test('タグのある記事の場合、タグをリンクにせず文字だけで並べる', () => {
  render(
    <PostTimeline
      posts={[{ slug: 'sample-post', title: 'サンプルの記事', date: '2026/02/28', tags: ['TypeScript', 'CSS'] }]}
    />,
  );

  expect(screen.getByText('TypeScript')).toBeDefined();
  expect(screen.getByText('CSS')).toBeDefined();
  expect(screen.getAllByRole('link')).toHaveLength(1);
});
