import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

const navigation = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
}));

const engineLoader = vi.hoisted(() => ({ loadSearchEngine: vi.fn() }));
vi.mock('./engineLoader', () => ({
  loadSearchEngine: engineLoader.loadSearchEngine,
}));

type StubProps = {
  isClosing: boolean;
  isInstant: boolean;
  popularPosts: unknown[];
  onRequestCloseAction: () => void;
  onClosedAction: () => void;
};

function StubSearchDialog({ isClosing, isInstant, popularPosts, onRequestCloseAction, onClosedAction }: StubProps) {
  return (
    <div
      aria-label="記事検索"
      data-closing={String(isClosing)}
      data-instant={String(isInstant)}
      data-popular-count={popularPosts.length}
      role="dialog"
    >
      <button onClick={onRequestCloseAction} type="button">
        閉じる要求
      </button>
      <button onClick={onClosedAction} type="button">
        閉じ終えた
      </button>
    </div>
  );
}

vi.mock('./SearchDialog', () => ({ SearchDialog: StubSearchDialog }));

import { SearchProvider } from './SearchProvider';
import { SearchTrigger } from './SearchTrigger';

// vi.mock の factory から then を返して import() を拒否させない。Vitest の browser mode は、元の module に無い名前の export を捨てるため。
// 公開の API には import() を差し替える手段が無いので、Vitest が import() を包む内部の関数を差し替える
const spyOnDynamicImport = () => vi.spyOn(Reflect.get(window, '__vitest_browser_runner__'), 'wrapDynamicImport');

async function settleDialogImport() {
  await act(async () => {
    await vi.dynamicImportSettled();
  });
}

// rerender に同じ要素を渡さず、毎回新しい要素を作る。同じ要素だと React が描画を省き、usePathname が読み直されない
function renderProvider() {
  const createUi = () => (
    <SearchProvider popularPosts={[{ slug: 'popular-1', title: '人気の記事' }]}>
      <SearchTrigger />
      <input aria-label="別の入力欄" />
    </SearchProvider>
  );
  const { rerender } = render(createUi());

  return { rerender: () => rerender(createUi()) };
}

const getTrigger = () => screen.getByRole('button', { name: '記事検索' });
const getDialog = () => screen.getByRole('dialog', { name: '記事検索' });
const queryDialog = () => screen.queryByRole('dialog', { name: '記事検索' });

async function openDialog() {
  fireEvent.click(getTrigger());
  await settleDialogImport();
}

beforeEach(() => {
  navigation.pathname = '/';
  engineLoader.loadSearchEngine.mockReset();
  engineLoader.loadSearchEngine.mockResolvedValue({});
});

test('ボタンを押した場合、読み込みが終わってから、閉じる途中でない検索ダイアログに候補の記事を渡して描画する', async () => {
  renderProvider();

  fireEvent.click(getTrigger());
  expect(queryDialog()).toBeNull();

  await settleDialogImport();

  expect(getDialog().getAttribute('data-closing')).toBe('false');
  expect(getDialog().getAttribute('data-popular-count')).toBe('1');
});

test('開くときに、検索データの読み込みも並行して始める', async () => {
  renderProvider();

  await openDialog();

  expect(engineLoader.loadSearchEngine).toHaveBeenCalled();
});

test('ボタンの aria-keyshortcuts が示す / キーでも開く', async () => {
  renderProvider();
  expect(getTrigger().getAttribute('aria-keyshortcuts')).toBe('/ Meta+K Control+K');

  const wasNotPrevented = fireEvent.keyDown(document.body, { key: '/' });
  await settleDialogImport();

  expect(wasNotPrevented).toBe(false);
  expect(getDialog()).toBeDefined();
});

test('ショートカットで開いた場合だけ、検索ダイアログに動かさない指定を渡す', async () => {
  renderProvider();

  await openDialog();
  expect(getDialog().getAttribute('data-instant')).toBe('false');

  fireEvent.click(screen.getByRole('button', { name: '閉じる要求' }));
  fireEvent.keyDown(document.body, { key: '/' });
  await settleDialogImport();
  expect(getDialog().getAttribute('data-instant')).toBe('true');
});

test('Ctrl+K でも開く', async () => {
  renderProvider();

  const wasNotPrevented = fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true });
  await settleDialogImport();

  expect(wasNotPrevented).toBe(false);
  expect(getDialog()).toBeDefined();
});

test('入力欄・IME の変換中・ほかのキーの場合、開かない', async () => {
  renderProvider();
  const input = screen.getByLabelText('別の入力欄');

  const typedInInput = fireEvent.keyDown(input, { key: '/' });
  const modifierKInInput = fireEvent.keyDown(input, { key: 'k', metaKey: true });
  const composing = fireEvent.keyDown(document.body, { key: '/', isComposing: true });
  const processKey = fireEvent.keyDown(document.body, { key: '/', keyCode: 229 });
  const otherKey = fireEvent.keyDown(document.body, { key: 'a' });
  const plainK = fireEvent.keyDown(document.body, { key: 'k' });
  await settleDialogImport();

  expect([typedInInput, modifierKInInput, composing, processKey, otherKey, plainK]).toEqual([
    true,
    true,
    true,
    true,
    true,
    true,
  ]);
  expect(queryDialog()).toBeNull();
});

test('開いている間は、/ キーを受け付けない', async () => {
  renderProvider();
  await openDialog();

  const wasNotPrevented = fireEvent.keyDown(document.body, { key: '/' });

  expect(wasNotPrevented).toBe(true);
});

test('閉じる途中に / キーを押した場合、閉じ終えるのを待たず、同じダイアログを開き直す', async () => {
  renderProvider();
  await openDialog();
  fireEvent.click(screen.getByRole('button', { name: '閉じる要求' }));
  const closingDialog = getDialog();

  fireEvent.keyDown(document.body, { key: '/' });
  await settleDialogImport();

  expect(getDialog()).toBe(closingDialog);
  expect(getDialog().getAttribute('data-closing')).toBe('false');
});

test('閉じる途中に開き直したあとに閉じ終えの知らせが届いた場合、開き直したダイアログを閉じない', async () => {
  renderProvider();
  await openDialog();
  fireEvent.click(screen.getByRole('button', { name: '閉じる要求' }));
  fireEvent.keyDown(document.body, { key: '/' });
  await settleDialogImport();

  fireEvent.click(screen.getByRole('button', { name: '閉じ終えた' }));

  expect(getDialog().getAttribute('data-closing')).toBe('false');
});

test('閉じる要求を受けた場合、閉じる途中の間は描画を保ち、閉じ終えたら外す', async () => {
  renderProvider();
  await openDialog();

  fireEvent.click(screen.getByRole('button', { name: '閉じる要求' }));
  expect(getDialog().getAttribute('data-closing')).toBe('true');

  fireEvent.click(screen.getByRole('button', { name: '閉じ終えた' }));
  expect(queryDialog()).toBeNull();
});

test('閉じる途中に閉じる要求が重なっても、閉じる途中のまま描画を保つ', async () => {
  renderProvider();
  await openDialog();

  fireEvent.click(screen.getByRole('button', { name: '閉じる要求' }));
  fireEvent.click(screen.getByRole('button', { name: '閉じる要求' }));

  expect(getDialog().getAttribute('data-closing')).toBe('true');
});

test('閉じ終えたあとは、もう一度開ける', async () => {
  renderProvider();
  await openDialog();
  fireEvent.click(screen.getByRole('button', { name: '閉じる要求' }));
  fireEvent.click(screen.getByRole('button', { name: '閉じ終えた' }));

  await openDialog();

  expect(getDialog().getAttribute('data-closing')).toBe('false');
});

test('開いている間に画面遷移した場合、閉じる途中にする', async () => {
  const { rerender } = renderProvider();
  await openDialog();

  navigation.pathname = '/next';
  rerender();

  expect(getDialog().getAttribute('data-closing')).toBe('true');
});

test('画面遷移がなければ、再描画しても閉じない', async () => {
  const { rerender } = renderProvider();
  await openDialog();

  rerender();

  expect(getDialog().getAttribute('data-closing')).toBe('false');
});

test('閉じている間に画面遷移した場合、次に開くときへ影響せず、/ キーでも開ける', async () => {
  const { rerender } = renderProvider();
  navigation.pathname = '/next';
  rerender();
  expect(queryDialog()).toBeNull();

  fireEvent.keyDown(document.body, { key: '/' });
  await settleDialogImport();

  expect(getDialog().getAttribute('data-closing')).toBe('false');
});

test('読み込みに失敗した場合、ログを残して閉じたままにし、ボタンと / キーから開き直せる', async () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  renderProvider();
  const dynamicImport = spyOnDynamicImport().mockRejectedValue(new Error('chunk load failed'));

  await openDialog();

  expect(consoleError).toHaveBeenCalledWith('Failed to load SearchDialog:', expect.any(Error));
  expect(queryDialog()).toBeNull();

  dynamicImport.mockRestore();
  fireEvent.keyDown(document.body, { key: '/' });
  await settleDialogImport();

  expect(getDialog()).toBeDefined();
});

test('ボタンに hover した場合、ダイアログと検索データを先に読み始める', async () => {
  renderProvider();
  const dynamicImport = spyOnDynamicImport();

  fireEvent.mouseEnter(getTrigger());
  await settleDialogImport();

  expect(dynamicImport).toHaveBeenCalled();
  expect(engineLoader.loadSearchEngine).toHaveBeenCalled();
  expect(queryDialog()).toBeNull();
});

test('ボタンに焦点が当たった場合も、先に読み始める', async () => {
  renderProvider();

  fireEvent.focus(getTrigger());
  await settleDialogImport();

  expect(engineLoader.loadSearchEngine).toHaveBeenCalled();
});

test('SearchProvider の外にボタンを置いた場合、エラーにする', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);

  expect(() => render(<SearchTrigger />)).toThrow('useSearchOpener must be used within SearchProvider');
});
