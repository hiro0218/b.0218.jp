import { cleanup, render, screen, within } from '@testing-library/react';
import { StrictMode, useRef } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { HEADER_HEIGHT_PX } from '@/ui/styled/constant';
import { PostMokuji } from './Mokuji';

vi.mock('next/navigation', () => ({ usePathname: () => '/test' }));

const observerOptions: (IntersectionObserverInit | undefined)[] = [];

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(_callback: unknown, options?: IntersectionObserverInit) {
        observerOptions.push(options);
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(cleanup);

function Article({ html, className }: { html: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <>
      <PostMokuji className={className} refContent={ref} />
      <div dangerouslySetInnerHTML={{ __html: html }} ref={ref} />
    </>
  );
}

test('見出しの「#」リンクは、見出しの文字を含む名前を持ち、その見出しへ移動する', () => {
  render(<Article html="<h2>はじめに</h2><h3>検証ツール</h3>" />);

  const anchors = screen.getAllByRole('link', { name: (name) => name.endsWith('へのリンク') });
  expect(anchors.map((anchor) => anchor.getAttribute('aria-label'))).toEqual([
    '「はじめに」へのリンク',
    '「検証ツール」へのリンク',
  ]);
  expect(screen.queryAllByRole('link', { name: '#' })).toEqual([]);

  expect(anchors[1].getAttribute('href')).toBe(screen.getByRole('link', { name: '検証ツール' }).getAttribute('href'));
});

test('目次の nav は「目次」という名前を持ち、見出しがあれば表示する', () => {
  render(<Article html="<h2>はじめに</h2>" />);

  expect(screen.getByRole('navigation', { name: '目次' }).getAttribute('data-visible')).toBe('true');
});

test.each([
  ['見出しが 1 つも無い', '<p>本文だけ</p>'],
  ['見出しが引用の中にしか無い', '<blockquote><h2>引用の見出し</h2></blockquote>'],
])('%s記事では、目次の枠を隠す', (_name, html) => {
  render(<Article html={html} />);

  expect(screen.getByRole('navigation', { name: '目次' }).getAttribute('data-visible')).toBe('false');
});

test('className を渡した場合、目次の nav に付ける', () => {
  render(<Article className="from-parent" html="<h2>はじめに</h2>" />);

  expect(screen.getByRole('navigation', { name: '目次' }).classList.contains('from-parent')).toBe(true);
});

test('StrictMode で effect が 2 回実行されても、目次の一覧は 1 つだけ作る', () => {
  render(
    <StrictMode>
      <Article html="<h2>はじめに</h2><h2>おわりに</h2>" />
    </StrictMode>,
  );

  const nav = screen.getByRole('navigation', { name: '目次' });
  expect(nav.querySelectorAll('[data-mokuji-list]')).toHaveLength(1);
  expect(within(nav).getAllByRole('listitem')).toHaveLength(2);
});

// 100px のような具体値で比べない。ヘッダーの高さや余白を調整すると、基準が正しいままでも落ちるため。
// 16px は post-content/index.css の scroll-margin-top の余白。基準がこれより上だと、目次のリンクで着地した見出しが現在地にならない
test('現在地の判定は、見出しの着地位置（固定ヘッダーの高さ + 16px）以上、画面の上端から下げた位置を基準にする', () => {
  observerOptions.length = 0;

  render(<Article html="<h2>はじめに</h2>" />);

  const offset = -Number.parseFloat(observerOptions.at(-1)?.rootMargin ?? '0');
  expect(offset).toBeGreaterThanOrEqual(HEADER_HEIGHT_PX + 16);
});
