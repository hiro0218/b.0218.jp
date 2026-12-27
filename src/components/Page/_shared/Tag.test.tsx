import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { PostTag } from './Tag';

afterEach(cleanup);

it('リンクのタグの場合、rel="tag" とタグページへの href を付ける', () => {
  render(<PostTag size="chip" tags={[{ name: 'react', isNavigable: true }]} />);

  const link = screen.getByRole('link', { name: 'react' });
  expect(link.getAttribute('rel')).toBe('tag');
  expect(link.getAttribute('href')).toBe('/tags/react');
});

it('labelClassName を渡さない場合、リンクはタグ名を span で包まない', () => {
  render(<PostTag size="chip" tags={[{ name: 'react', isNavigable: true }]} />);

  // タグ名を包む要素があれば、getByText はリンクでなくその要素を返す
  expect(screen.getByText('react')).toBe(screen.getByRole('link', { name: 'react' }));
});

it('labelClassName を渡した場合、リンクはタグ名を包む span にクラスを付ける', () => {
  render(<PostTag labelClassName="p-category" size="chip" tags={[{ name: 'react', isNavigable: true }]} />);

  const link = screen.getByRole('link', { name: 'react' });
  expect(link.classList.contains('p-category')).toBe(false);
  const label = screen.getByText('react');
  expect(link.contains(label)).toBe(true);
  expect(label.tagName).toBe('SPAN');
  expect(label.classList.contains('p-category')).toBe(true);
});

it('labelClassName を渡した場合、リンクでないタグは span 自身にクラスを付ける', () => {
  render(<PostTag labelClassName="p-category" size="chip" tags={[{ name: 'go' }]} />);

  // リンクでないタグはロールを持たないので、文字で探す
  const tag = screen.getByText('go');
  expect(tag.tagName).toBe('SPAN');
  expect(tag.classList.contains('p-category')).toBe(true);
});

it('リンクでないタグの場合、タグ名を支援技術から隠さない', () => {
  render(<PostTag size="chip" tags={[{ name: 'go' }]} />);

  expect(screen.getByText('go').closest('[aria-hidden="true"]')).toBeNull();
});

it('size が chip と pill で違う場合、タグに付くクラスが変わる', () => {
  render(<PostTag size="chip" tags={[{ name: 'go' }]} />);
  const chip = screen.getByText('go').className;
  cleanup();
  render(<PostTag size="pill" tags={[{ name: 'go' }]} />);
  const pill = screen.getByText('go').className;

  expect(chip).toBeTruthy();
  expect(pill).toBeTruthy();
  expect(chip).not.toBe(pill);
});
