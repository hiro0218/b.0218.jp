import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

let mockPathname = '/';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

import { NavigationLink } from './NavigationLink';

function renderTagsLink(pathname: string) {
  mockPathname = pathname;
  render(<NavigationLink href="/tags">tags</NavigationLink>);

  return screen.getByRole('link', { name: 'tags' });
}

test('いまのページが項目のパスと同じ場合、aria-current="page" を付ける', () => {
  expect(renderTagsLink('/tags').getAttribute('aria-current')).toBe('page');
});

test('いまのページが項目の配下にある場合、aria-current="page" を付ける', () => {
  expect(renderTagsLink('/tags/JavaScript').getAttribute('aria-current')).toBe('page');
});

test('パスの区切りが違う別のページの場合、aria-current を付けない', () => {
  expect(renderTagsLink('/tags-old').hasAttribute('aria-current')).toBe(false);
});

test('別の項目のページの場合、aria-current を付けない', () => {
  expect(renderTagsLink('/popular').hasAttribute('aria-current')).toBe(false);
});

// 共有の定数にせず、ファイルの文字列から読む。css のテンプレートに ${} を埋め込むと、その規則がクラスから落ちるため
test('Footer の Nav は、項目の左右の余白の CSS 変数を上書きし、同じ変数の負の margin で先頭の項目をそろえる', () => {
  const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
  const variable = read('./NavigationLink.tsx').match(/padding-inline: var\((--[\w-]+), /)?.[1];
  const footerNav = read('./Footer.tsx').match(/const Nav = styled\.nav`([^`]*)`/)?.[1];

  expect(variable).toBeDefined();
  expect(footerNav).toContain(`${variable}: `);
  expect(footerNav).toContain(`margin-left: calc(var(${variable}) * -1);`);
});
