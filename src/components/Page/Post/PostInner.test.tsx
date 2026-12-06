import { readFileSync } from 'node:fs';
import { render } from '@testing-library/react';
import { expect, test } from 'vitest';

import { PostInner } from './PostInner';

// new URL の第 1 引数に文字列リテラルを直接書かない。Vite がアセットの URL に書き換え、file: でなくなるため
const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');

test('記事ページの枠は、フッターが記事ページかを判定する属性を出す', () => {
  const postLayout = read('../../../ui/styled/components/postLayout.ts');
  const selector = postLayout.match(/:root:has\(\[([\w-]+)\]\)/)?.[1];

  const { container } = render(<PostInner>本文</PostInner>);

  expect(selector).toBeDefined();
  expect(container.firstElementChild?.hasAttribute(selector ?? '')).toBe(true);
});
