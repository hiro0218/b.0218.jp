import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

import { Navigation } from './Navigation';

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaQueryList),
  );
});

test('展開中にナビの中で Esc を押した場合、閉じてトリガーへフォーカスを戻す', () => {
  render(<Navigation />);
  const toggle = screen.getByRole('button', { name: 'ナビゲーションを開く' });
  fireEvent.click(toggle);
  const link = screen.getByRole('link', { name: 'tags' });
  link.focus();

  fireEvent.keyDown(link, { key: 'Escape' });

  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(toggle);
});

test('展開中に別の dialog（検索など）の中で Esc を押した場合、ナビは閉じない', () => {
  render(
    <>
      <Navigation />
      <dialog open>
        <button type="button">検索を閉じる</button>
      </dialog>
    </>,
  );
  const toggle = screen.getByRole('button', { name: 'ナビゲーションを開く' });
  fireEvent.click(toggle);

  fireEvent.keyDown(screen.getByRole('button', { name: '検索を閉じる' }), { key: 'Escape' });

  expect(toggle.getAttribute('aria-expanded')).toBe('true');
});

test('展開中にナビの項目を押した場合、閉じる', () => {
  render(<Navigation />);
  const toggle = screen.getByRole('button', { name: 'ナビゲーションを開く' });
  fireEvent.click(toggle);

  // 遷移を止める。jsdom は遷移を実装しておらず、押すと警告を出すため
  const link = screen.getByRole('link', { name: 'tags' });
  link.addEventListener('click', (event) => event.preventDefault());
  fireEvent.click(link);

  expect(toggle.getAttribute('aria-expanded')).toBe('false');
});

test('展開中にナビの外を操作した場合、閉じる', () => {
  render(
    <>
      <Navigation />
      <button type="button">ナビの外</button>
    </>,
  );
  const toggle = screen.getByRole('button', { name: 'ナビゲーションを開く' });
  fireEvent.click(toggle);

  // 領域の外の操作は pointerdown とその後の click の組で判定される（useDisclosure.test.tsx と同じ）
  const outside = screen.getByRole('button', { name: 'ナビの外' });
  fireEvent.pointerDown(outside);
  fireEvent.click(outside);

  expect(toggle.getAttribute('aria-expanded')).toBe('false');
});

// inert を見る。jsdom は inert の要素への焦点を止めないため、焦点の移動では確かめられない。
// Playwright の Chromium でも確かめられない。Chromium は display を保って閉じる間のパネルを、inert が無くても押させず焦点も入れないため（WebKit は入れる）
test('モバイル幅でナビを閉じた場合、閉じる動きの間も項目が操作を受けないよう、ナビを inert にする', () => {
  render(<Navigation />);
  const toggle = screen.getByRole('button', { name: 'ナビゲーションを開く' });
  fireEvent.click(toggle);
  const nav = screen.getByRole('navigation', { name: 'ヘッダー' });
  expect(nav.hasAttribute('inert')).toBe(false);

  fireEvent.click(toggle);

  expect(nav.hasAttribute('inert')).toBe(true);
});

test('デスクトップ幅の場合、開閉の状態によらず、ナビを inert にしない', () => {
  vi.mocked(window.matchMedia).mockReturnValue(Object.assign(window.matchMedia(''), { matches: true }));

  render(<Navigation />);

  expect(screen.getByRole('navigation', { name: 'ヘッダー' }).hasAttribute('inert')).toBe(false);
});

test('展開中にデスクトップ幅になった場合、閉じる', () => {
  let isDesktop = false;
  const changeListeners: (() => void)[] = [];
  vi.mocked(window.matchMedia).mockImplementation(
    () =>
      ({
        get matches() {
          return isDesktop;
        },
        addEventListener: (_type: string, listener: () => void) => changeListeners.push(listener),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList,
  );
  render(<Navigation />);
  const toggle = screen.getByRole('button', { name: 'ナビゲーションを開く' });
  fireEvent.click(toggle);

  act(() => {
    isDesktop = true;
    for (const listener of changeListeners) listener();
  });

  expect(toggle.getAttribute('aria-expanded')).toBe('false');
});

test('クリックでフォーカスが移らない場合も、開いた直後に Esc を押すと閉じ、トリガーにフォーカスがある', () => {
  render(<Navigation />);
  const toggle = screen.getByRole('button', { name: 'ナビゲーションを開く' });
  fireEvent.click(toggle);

  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(toggle);
});

test('展開中に焦点がナビの外へ移った場合、閉じる', () => {
  render(
    <>
      <Navigation />
      <button type="button">ナビの外</button>
    </>,
  );
  const toggle = screen.getByRole('button', { name: 'ナビゲーションを開く' });
  fireEvent.click(toggle);

  act(() => screen.getByRole('button', { name: 'ナビの外' }).focus());

  expect(toggle.getAttribute('aria-expanded')).toBe('false');
});

test('展開中に焦点がナビの項目から別の項目へ移った場合、閉じない', () => {
  render(<Navigation />);
  const toggle = screen.getByRole('button', { name: 'ナビゲーションを開く' });
  fireEvent.click(toggle);
  act(() => screen.getByRole('link', { name: 'tags' }).focus());

  act(() => screen.getByRole('link', { name: 'popular' }).focus());

  expect(toggle.getAttribute('aria-expanded')).toBe('true');
});
