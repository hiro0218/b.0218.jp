import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => router,
}));

vi.mock('~/dist/search.json', () => ({
  default: {
    searchIndex: { css: [0] },
    searchData: [{ slug: 'css-basics', title: 'CSS の基礎', tags: ['CSS'] }],
  },
}));

import { Header } from '@/components/App/Header';
import { SearchProvider } from '@/components/App/Search/SearchProvider';

beforeAll(() => {
  // 閉じる遷移を実際に待たない。遷移の長さだけテストが遅くなるため、遷移が無いものとして扱う
  Object.defineProperty(HTMLElement.prototype, 'getAnimations', { configurable: true, value: () => [] });
});

// 検索ダイアログは、最初のテストの中で初めて読み込ませない。全体の並列実行では、初回の読み込みが findBy の既定の待ち時間（1 秒）を超え、最初のテストが落ちるため
beforeAll(async () => {
  await import('@/components/App/Search/SearchDialog');
});

beforeEach(() => {
  // Navigation を vi.mock で置き換えない。内部ファイルのパスに結びつくため。window.matchMedia だけを差し替え、テストの画面の幅で結果が変わらないようにする
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaQueryList),
  );
  router.push.mockClear();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(cleanup);

function renderHeader() {
  render(
    <SearchProvider popularPosts={[]}>
      <Header />
    </SearchProvider>,
  );
}

test('ヘッダーの検索ボタンを押した場合、検索ダイアログを開いて、入力欄に焦点を置く', async () => {
  renderHeader();

  fireEvent.click(screen.getByRole('button', { name: '記事検索' }));

  const input = await screen.findByRole('combobox', { name: '検索キーワード' });
  expect(document.activeElement).toBe(input);
});

test('検索結果の記事を Enter で開いた場合、記事へ移動し、ダイアログを閉じて、閉じる遷移の終わりで外す', async () => {
  renderHeader();
  fireEvent.click(screen.getByRole('button', { name: '記事検索' }));
  const input = await screen.findByRole('combobox', { name: '検索キーワード' });

  fireEvent.change(input, { target: { value: 'css' } });
  await screen.findByRole('option', { name: 'CSS の基礎' });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'Enter' });

  expect(router.push).toHaveBeenCalledWith('/css-basics.html');

  // hidden を外さない。閉じた dialog も role の検索から外れ、外し忘れと区別できないため
  await waitFor(() => expect(screen.queryByRole('dialog', { hidden: true })).toBeNull());
});
