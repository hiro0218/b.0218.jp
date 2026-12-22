import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { commands } from 'vitest/browser';

import { PostInner } from './PostInner';

test('記事ページの枠は、フッターが記事ページかを判定する属性を出す', async () => {
  const postLayoutSource = await commands.readFile('src/ui/styled/components/postLayout.ts');
  const selector = postLayoutSource.match(/:root:has\(\[([\w-]+)\]\)/)?.[1];

  const { container } = render(<PostInner>本文</PostInner>);

  expect(selector).toBeDefined();
  expect(container.firstElementChild?.hasAttribute(selector ?? '')).toBe(true);
});
