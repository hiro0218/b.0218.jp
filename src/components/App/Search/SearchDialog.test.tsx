import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { SITE_URL } from '@/constants';
import { SEARCH_LABELS } from './constants';
import { createSearchEngine, type SearchEngine } from './engine';
import { SearchDialog } from './SearchDialog';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
}));

const loader = vi.hoisted(() => ({
  engine: null as SearchEngine | null,
  loadSearchEngine: vi.fn(),
}));
vi.mock('./engineLoader', () => ({
  getLoadedSearchEngine: () => loader.engine,
  loadSearchEngine: loader.loadSearchEngine,
}));

const RECENT_KEY = 'recent-searches';
const STATE_KEY = 'search-state';
const MINUTE = 60 * 1000;

const engine = createSearchEngine({
  searchIndex: { css: [0, 1], react: [1, 2], 'next.js': [3] },
  searchData: [
    { slug: 'css-basics', title: 'CSS の基礎', tags: ['CSS'] },
    { slug: 'react-css', title: 'React と CSS の設計', tags: ['React', 'CSS'] },
    { slug: 'hooks', title: 'フックの設計', tags: ['React'] },
    { slug: 'nextjs', title: 'Next.js 入門', tags: ['Next.js'] },
  ],
});

const showModal = vi.fn(function (this: HTMLDialogElement) {
  this.setAttribute('open', '');
});
const closeDialog = vi.fn(function (this: HTMLDialogElement) {
  this.removeAttribute('open');
});
const scrollTo = vi.fn();
const scrollIntoView = vi.fn();
// 閉じる遷移を実際に動かさない。終わる時点をテストが決められないため、テストが決着させる Promise で表す
let runningAnimations: Pick<Animation, 'finished'>[] = [];

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: showModal });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: closeDialog });
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: scrollTo });
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });
  Object.defineProperty(HTMLElement.prototype, 'getAnimations', { configurable: true, value: () => runningAnimations });
});

beforeEach(() => {
  loader.engine = engine;
  loader.loadSearchEngine.mockReset();
  loader.loadSearchEngine.mockResolvedValue(engine);
  router.push.mockClear();
  for (const mock of [showModal, closeDialog, scrollTo, scrollIntoView]) mock.mockClear();
  localStorage.clear();
  sessionStorage.clear();
  runningAnimations = [];
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderDialog(props: Partial<ComponentProps<typeof SearchDialog>> = {}) {
  const onRequestCloseAction = vi.fn();
  const onClosedAction = vi.fn();
  render(
    <SearchDialog
      isClosing={false}
      isInstant={false}
      onClosedAction={onClosedAction}
      onRequestCloseAction={onRequestCloseAction}
      popularPosts={[{ slug: 'popular-1', title: '人気の記事' }]}
      {...props}
    />,
  );

  return { onRequestCloseAction, onClosedAction };
}

// 閉じた dialog も探すので hidden を付ける
const getDialog = () => screen.getByRole<HTMLDialogElement>('dialog', { hidden: true });
const getInput = () => screen.getByRole<HTMLInputElement>('combobox', { name: '検索キーワード' });
const getOptions = () => screen.getAllByRole('option');
const getOptionTexts = () => getOptions().map((option) => option.textContent);
const getSelectedId = () => getInput().getAttribute('aria-activedescendant');

function typeQuery(value: string) {
  fireEvent.change(getInput(), { target: { value } });
  act(() => {
    vi.advanceTimersByTime(300);
  });
}

function stubEngineLoading() {
  const deferred = Promise.withResolvers<SearchEngine>();
  loader.engine = null;
  loader.loadSearchEngine.mockReturnValue(deferred.promise);

  return async () => {
    loader.engine = engine;
    await act(async () => {
      deferred.resolve(engine);
      await deferred.promise;
    });
  };
}

test('描画した場合、モーダルとして開き、入力欄に焦点を置く', () => {
  renderDialog();

  expect(showModal).toHaveBeenCalledTimes(1);
  expect(getDialog().hasAttribute('open')).toBe(true);
  expect(document.activeElement).toBe(getInput());
});

test('dialog は見出しと説明で名前づけされる', () => {
  renderDialog();

  expect(screen.getByRole('dialog', { name: '記事検索' }).getAttribute('aria-describedby')).toBeTruthy();
});

test('未入力の場合、最近の検索と、定番記事を並べ、何も選ばない', () => {
  localStorage.setItem(RECENT_KEY, JSON.stringify(['Next.js']));
  renderDialog();

  const listbox = screen.getByRole('listbox', { name: '検索の候補' });

  expect(within(listbox).getByRole('group', { name: '最近の検索' })).toBeDefined();
  expect(within(listbox).getByRole('group', { name: '定番記事' })).toBeDefined();
  expect(getOptionTexts()).toEqual(['Next.js', '人気の記事']);
  expect(getOptions().map((option) => option.getAttribute('aria-selected'))).toEqual(['false', 'false']);
  expect(getInput().hasAttribute('aria-activedescendant')).toBe(false);
});

test('保存された最近の検索が文字列の配列でない場合、候補に出さない', () => {
  localStorage.setItem(RECENT_KEY, JSON.stringify([1, 2]));
  renderDialog();

  expect(getOptionTexts()).toEqual(['人気の記事']);
});

test('保存された最近の検索が 5 件を超える場合、先頭の 5 件を出す', () => {
  localStorage.setItem(RECENT_KEY, JSON.stringify(['a', 'b', 'c', 'd', 'e', 'f']));
  renderDialog({ popularPosts: [] });

  expect(getOptionTexts()).toEqual(['a', 'b', 'c', 'd', 'e']);
});

test('入力した場合、待たずに検索結果を出し、何も選ばない', () => {
  vi.useFakeTimers();
  renderDialog();

  fireEvent.change(getInput(), { target: { value: 'css' } });

  expect(screen.getByRole('listbox', { name: '検索結果' })).toBeDefined();
  expect(screen.queryByRole('group')).toBeNull();
  expect(getOptionTexts()).toEqual(['CSS の基礎', 'React と CSS の設計']);
  expect(getSelectedId()).toBeNull();
});

test('入力を変えた場合、選択を外し、新しい結果が出ても何も選ばない', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });
  expect(getSelectedId()).toBe('search-result-css-basics');

  fireEvent.change(getInput(), { target: { value: 'react' } });
  expect(getSelectedId()).toBeNull();

  act(() => {
    vi.advanceTimersByTime(300);
  });
  expect(getSelectedId()).toBeNull();
});

test('実行済みの語へ戻る入力の場合、途中の語の結果を残さない', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');

  fireEvent.change(getInput(), { target: { value: 'react' } });
  fireEvent.change(getInput(), { target: { value: 'css ' } });
  act(() => {
    vi.advanceTimersByTime(300);
  });

  expect(getOptionTexts()).toEqual(['CSS の基礎', 'React と CSS の設計']);
});

// 1 つの act にまとめる。act を分けると、打鍵ごとに結果の描画まで終わり、描画が打鍵に追いつかない状況にならないため
test('結果の描画が追いつく前に実行済みの語へ戻した場合、途中の語の結果を後から出さない', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');

  act(() => {
    fireEvent.change(getInput(), { target: { value: 'next.js' } });
    fireEvent.change(getInput(), { target: { value: 'css' } });
  });

  expect(getOptionTexts()).toEqual(['CSS の基礎', 'React と CSS の設計']);
});

test('結果の描画が追いつく前に End と Enter を押した場合、前の語の行でなく、入力した語の結果を開く', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');

  act(() => {
    fireEvent.change(getInput(), { target: { value: 'next.js' } });
    expect(getOptionTexts()).toEqual(['CSS の基礎', 'React と CSS の設計']);
    fireEvent.keyDown(getInput(), { key: 'End' });
  });
  expect(getSelectedId()).toBe('search-result-nextjs');
  fireEvent.keyDown(getInput(), { key: 'Enter' });

  expect(router.push).toHaveBeenCalledTimes(1);
  expect(router.push).toHaveBeenCalledWith('/nextjs.html');
});

test('入力した直後に ↓ で行を選んだ場合、入力が止まったあとも選択を外さない', () => {
  vi.useFakeTimers();
  renderDialog();
  fireEvent.change(getInput(), { target: { value: 'css' } });
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  act(() => {
    vi.advanceTimersByTime(300);
  });

  expect(getSelectedId()).toBe('search-result-css-basics');
});

test('空白だけにした場合、検索を取り消して候補へ戻す', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');

  typeQuery('   ');

  expect(screen.getByRole('listbox', { name: '検索の候補' })).toBeDefined();
  expect(sessionStorage.getItem(STATE_KEY)).toBeNull();
});

test('何も選んでいない状態で Enter を押した場合、待たずに入力欄の語で検索して先頭の行を選び、記事は開かない', () => {
  vi.useFakeTimers();
  renderDialog();

  fireEvent.change(getInput(), { target: { value: 'css' } });
  fireEvent.keyDown(getInput(), { key: 'Enter' });

  expect(getOptionTexts()).toEqual(['CSS の基礎', 'React と CSS の設計']);
  expect(getSelectedId()).toBe('search-result-css-basics');
  expect(screen.getByText('Enter')).toBeDefined();
  expect(router.push).not.toHaveBeenCalled();
});

test('結果が出ていて何も選んでいない状態で Enter を 2 回押した場合、先頭の記事を開く', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');

  fireEvent.keyDown(getInput(), { key: 'Enter' });
  expect(router.push).not.toHaveBeenCalled();

  fireEvent.keyDown(getInput(), { key: 'Enter' });
  expect(router.push).toHaveBeenCalledWith('/css-basics.html');
});

test('行を選んだまま焦点がほかのボタンへ移った場合、選択と Enter の案内を隠し、入力欄へ戻ると同じ行を選び直す', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');
  fireEvent.keyDown(getInput(), { key: 'End' });

  act(() => screen.getByRole('button', { name: 'キーワードを消す' }).focus());

  expect(getSelectedId()).toBeNull();
  expect(getOptions().map((option) => option.getAttribute('aria-selected'))).toEqual(['false', 'false']);
  expect(screen.queryByText('Enter')).toBeNull();

  act(() => getInput().focus());

  expect(getSelectedId()).toBe('search-result-react-css');
  expect(screen.getByText('Enter')).toBeDefined();
});

test('0 件の場合、一致する記事が無いことと Google 検索を結果の場所に出し、フッターは出さない', () => {
  vi.useFakeTimers();
  renderDialog();

  typeQuery('zz&qq');

  expect(screen.getByText('zz&qq').closest('p')?.textContent).toBe('「zz&qq」に一致する記事はありません');
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(screen.queryByText('Enter')).toBeNull();
  expect(screen.queryByText('「zz&qq」の検索結果0件')).toBeNull();
  const googleLink = screen.getByRole('link', { name: 'Google で「zz&qq」を検索（外部サイト）' });
  expect(googleLink.getAttribute('target')).toBe('_blank');
  const url = new URL(googleLink.getAttribute('href') ?? '');
  expect(url.origin + url.pathname).toBe('https://www.google.com/search');
  expect(url.searchParams.get('q')).toBe(`site:${new URL(SITE_URL).host} zz&qq`);
});

test('結果がある場合、フッターに Google 検索とキー操作の案内を出し、案内は選択の有無で切り替える', () => {
  vi.useFakeTimers();
  renderDialog();

  typeQuery('css');

  expect(screen.getByRole('link', { name: 'Google で「css」を検索（外部サイト）' })).toBeDefined();
  expect(screen.getByText('Esc')).toBeDefined();
  expect(screen.getByText('↓')).toBeDefined();
  expect(screen.queryByText('↑')).toBeNull();
  expect(screen.queryByText('Enter')).toBeNull();

  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  expect(screen.getByText('↑')).toBeDefined();
  expect(screen.getByText('Enter')).toBeDefined();
});

test('0 件で一覧が無い場合、combobox は一覧を指さず、閉じた状態を示す', () => {
  vi.useFakeTimers();
  renderDialog();
  expect(getInput().getAttribute('aria-expanded')).toBe('true');
  expect(getInput().getAttribute('aria-controls')).toBe(screen.getByRole('listbox').id);

  typeQuery('zzqqxx');

  expect(getInput().getAttribute('aria-expanded')).toBe('false');
  expect(getInput().hasAttribute('aria-controls')).toBe(false);
});

test('タグだけに一致した行は一致したタグを出し、タイトルにも一致した行は出さない', () => {
  vi.useFakeTimers();
  renderDialog();

  typeQuery('react');

  const [withTitle, tagOnly] = getOptions();
  expect(within(withTitle).queryByText('タグに一致')).toBeNull();
  expect(within(tagOnly).getByText('タグに一致')).toBeDefined();
  expect(within(tagOnly).getByText('React')).toBeDefined();
});

test('検索結果の件数と検索語を、画面と読み上げの領域に 1 回ずつ出す', () => {
  vi.useFakeTimers();
  renderDialog();

  typeQuery('css');

  const status = screen.getByRole('status');
  expect(status.textContent).toBe('2件の検索結果が見つかりました。「css」の検索結果です。');
  expect(status.className).toContain('sr-only');
  expect(screen.getByText('「css」の検索結果2件').getAttribute('aria-hidden')).toBe('true');
});

test('続けて入力した場合、件数は打鍵ごとに読み上げず、入力が 300ms 止まってから最後の語の分だけ読み上げる', () => {
  vi.useFakeTimers();
  renderDialog();
  const status = screen.getByRole('status');

  for (const value of ['c', 'cs', 'css']) {
    fireEvent.change(getInput(), { target: { value } });
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(status.textContent).toBe('');
  }
  act(() => {
    vi.advanceTimersByTime(1);
  });

  expect(status.textContent).toBe('2件の検索結果が見つかりました。「css」の検索結果です。');
});

test('0 件の場合も、検索語つきで 0 件と読み上げる', () => {
  vi.useFakeTimers();
  renderDialog();

  typeQuery('zzqqxx');

  expect(screen.getByRole('status').textContent).toBe('0件の検索結果が見つかりました。「zzqqxx」の検索結果です。');
});

test('検索語が長い場合、20 文字までに省略して読み上げる', () => {
  vi.useFakeTimers();
  renderDialog();

  typeQuery('あ'.repeat(25));

  expect(screen.getByRole('status').textContent).toContain(`「${'あ'.repeat(20)}...」`);
});

test('未入力で候補を出している場合、候補の数を検索結果として読み上げない', () => {
  renderDialog();

  expect(screen.getByRole('status').textContent).toBe('');
});

test('エンジンの読み込み待ちの間は、検索中と出し、結果も 0 件の案内も出さず、読み上げもしない。読み込みが済んだら結果を出す', async () => {
  vi.useFakeTimers();
  const finishLoading = stubEngineLoading();
  renderDialog();

  typeQuery('css');

  expect(screen.getByText('「css」を検索しています...')).toBeDefined();
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(screen.queryByText('に一致する記事はありません', { exact: false })).toBeNull();
  expect(screen.getByRole('status').textContent).toBe('');
  expect(screen.getByRole('link', { name: 'Google で「css」を検索（外部サイト）' })).toBeDefined();

  await finishLoading();

  expect(screen.queryByText('「css」を検索しています...')).toBeNull();
  expect(getOptionTexts()).toEqual(['CSS の基礎', 'React と CSS の設計']);
  expect(getSelectedId()).toBeNull();
});

test('エンジンの読み込みに失敗し続ける間に続けて入力した場合、打鍵ごとには読み込み直さない', async () => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  loader.engine = null;
  loader.loadSearchEngine.mockRejectedValue(new Error('network error'));
  renderDialog();

  for (const value of ['c', 'cs', 'css']) {
    fireEvent.change(getInput(), { target: { value } });
    await act(async () => {});
  }
  expect(loader.loadSearchEngine).not.toHaveBeenCalled();
  await act(async () => {
    vi.advanceTimersByTime(300);
  });

  expect(loader.loadSearchEngine).toHaveBeenCalledTimes(1);
});

// 1 つの act にまとめる。act を分けると、打ち足した語の描画が先に終わり、読み込みの完了と重ならないため
test('エンジンの読み込み待ち中に打ち足し、その語の描画と読み込みの完了が重なった場合も、打ち足した語の結果を出す', async () => {
  vi.useFakeTimers();
  const finishLoading = stubEngineLoading();
  renderDialog();
  typeQuery('css');
  fireEvent.change(getInput(), { target: { value: 'next.js' } });

  await act(async () => {
    vi.advanceTimersByTime(300);
    await finishLoading();
  });

  expect(getOptionTexts()).toEqual(['Next.js 入門']);
  expect(screen.getByRole('status').textContent).toContain('「next.js」の検索結果です。');
});

test('エンジンの読み込み待ち中に入力を消した場合、古い検索結果を反映しない', async () => {
  vi.useFakeTimers();
  const finishLoading = stubEngineLoading();
  const search = vi.spyOn(engine, 'search');
  renderDialog();

  typeQuery('css');
  typeQuery('');
  await finishLoading();

  expect(screen.getByRole('listbox', { name: '検索の候補' })).toBeDefined();
  // 候補の表示だけで済ませない。入力が空のあいだは、古い結果が入っても候補が出たままで、見分けられないため
  expect(search).not.toHaveBeenCalled();
});

test('エンジンの読み込みに失敗した場合、ログを残して失敗を表示し、次の入力でやり直す', async () => {
  vi.useFakeTimers();
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  loader.engine = null;
  loader.loadSearchEngine.mockRejectedValueOnce(new Error('network error'));
  renderDialog();

  typeQuery('css');
  await act(async () => {});

  expect(consoleError).toHaveBeenCalledWith('Failed to load search engine:', expect.any(Error));
  expect(screen.queryByRole('listbox')).toBeNull();

  loader.engine = engine;
  typeQuery('next.js');

  expect(getOptionTexts()).toEqual(['Next.js 入門']);
});

test('消去ボタンは入力があるときだけ出し、押すと入力・検索・保存した語を消して、入力欄に焦点を戻す', () => {
  vi.useFakeTimers();
  renderDialog();
  expect(screen.queryByRole('button', { name: 'キーワードを消す' })).toBeNull();
  typeQuery('css');
  const clearButton = screen.getByRole('button', { name: 'キーワードを消す' });
  // 焦点を移さずに click しない。fireEvent.click は焦点を移さず、実際のクリックと食い違う。消えるボタンに焦点が残って失われないことを見るため
  clearButton.focus();

  fireEvent.click(clearButton);

  expect(getInput().value).toBe('');
  expect(screen.getByRole('listbox', { name: '検索の候補' })).toBeDefined();
  expect(sessionStorage.getItem(STATE_KEY)).toBeNull();
  expect(document.activeElement).toBe(getInput());
  expect(screen.queryByRole('button', { name: 'キーワードを消す' })).toBeNull();
});

test('↓ を押した場合、何も選んでいない状態から 1 件目を選んで順に進み、末尾では動かない', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');

  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });
  expect(getSelectedId()).toBe('search-result-css-basics');

  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });
  expect(getSelectedId()).toBe('search-result-react-css');

  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });
  expect(getSelectedId()).toBe('search-result-react-css');
});

test('先頭の行で ↑ を押した場合は選択を外して入力欄へ戻し、何も選んでいない状態の ↑ は何もしない', () => {
  renderDialog({
    popularPosts: [
      { slug: 'p1', title: '記事 1' },
      { slug: 'p2', title: '記事 2' },
    ],
  });

  fireEvent.keyDown(getInput(), { key: 'ArrowUp' });
  expect(getSelectedId()).toBeNull();

  fireEvent.keyDown(getInput(), { key: 'Home' });
  expect(getSelectedId()).toBe('search-result-p1');

  fireEvent.keyDown(getInput(), { key: 'ArrowUp' });
  expect(getSelectedId()).toBeNull();
});

test('Home・End で先頭・末尾の行を選ぶ', () => {
  renderDialog({
    popularPosts: [
      { slug: 'p1', title: '記事 1' },
      { slug: 'p2', title: '記事 2' },
    ],
  });

  fireEvent.keyDown(getInput(), { key: 'End' });
  expect(getSelectedId()).toBe('search-result-p2');

  fireEvent.keyDown(getInput(), { key: 'Home' });
  expect(getSelectedId()).toBe('search-result-p1');
});

test('PageDown・PageUp で 10 行ずつ進み、端で止まる。何も選んでいない状態の PageUp は何もしない', () => {
  renderDialog({
    popularPosts: Array.from({ length: 25 }, (_, index) => ({ slug: `p${index}`, title: `記事 ${index}` })),
  });

  expect(fireEvent.keyDown(getInput(), { key: 'PageUp' })).toBe(true);
  expect(getSelectedId()).toBeNull();

  fireEvent.keyDown(getInput(), { key: 'Home' });
  fireEvent.keyDown(getInput(), { key: 'PageDown' });
  expect(getSelectedId()).toBe('search-result-p10');

  fireEvent.keyDown(getInput(), { key: 'PageDown' });
  fireEvent.keyDown(getInput(), { key: 'PageDown' });
  expect(getSelectedId()).toBe('search-result-p24');

  fireEvent.keyDown(getInput(), { key: 'PageUp' });
  expect(getSelectedId()).toBe('search-result-p14');

  fireEvent.keyDown(getInput(), { key: 'PageUp' });
  fireEvent.keyDown(getInput(), { key: 'PageUp' });
  expect(getSelectedId()).toBe('search-result-p0');
});

test('選んでいる行から ↑ を押した場合、1 つ前の行を選ぶ', () => {
  renderDialog({
    popularPosts: [
      { slug: 'p1', title: '記事 1' },
      { slug: 'p2', title: '記事 2' },
    ],
  });
  fireEvent.keyDown(getInput(), { key: 'End' });

  fireEvent.keyDown(getInput(), { key: 'ArrowUp' });

  expect(getSelectedId()).toBe('search-result-p1');
});

test.each(['ArrowDown', 'ArrowUp', 'Home', 'End'])(
  '行が無い状態で %s を押した場合、入力欄の既定の動作を止めない',
  (key) => {
    renderDialog({ popularPosts: [] });

    // fireEvent は、preventDefault されなかったときだけ true を返す
    expect(fireEvent.keyDown(getInput(), { key })).toBe(true);
  },
);

test.each(['ArrowDown', 'Home', 'End'])('行がある状態で %s を押した場合、入力欄の既定の動作を止める', (key) => {
  renderDialog({ popularPosts: [{ slug: 'p1', title: '記事 1' }] });

  expect(fireEvent.keyDown(getInput(), { key })).toBe(false);
});

test('↑ は、行を選んでいるときだけ入力欄の既定の動作を止める', () => {
  renderDialog({ popularPosts: [{ slug: 'p1', title: '記事 1' }] });
  expect(fireEvent.keyDown(getInput(), { key: 'ArrowUp' })).toBe(true);

  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  expect(fireEvent.keyDown(getInput(), { key: 'ArrowUp' })).toBe(false);
});

test('最近の検索と定番記事の境目でも、↓ で次の行へ 1 つずつ移る', () => {
  localStorage.setItem(RECENT_KEY, JSON.stringify(['css']));
  renderDialog();

  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });
  expect(getSelectedId()).toBe('search-recent-0');

  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });
  expect(getSelectedId()).toBe('search-result-popular-1');
});

test('一覧の行へ焦点が移っていても、キーで選択を動かし、焦点を入力欄へ戻す', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');
  const [first] = getOptions();
  first.focus();

  fireEvent.keyDown(first, { key: 'ArrowDown' });

  expect(getSelectedId()).toBe('search-result-css-basics');
  expect(document.activeElement).toBe(getInput());
});

test('選択中の記事で Enter を押した場合、引いた語を最近の検索へ残し、閉じる要求を出して記事へ移動する', () => {
  vi.useFakeTimers();
  const { onRequestCloseAction } = renderDialog();
  typeQuery('css');
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  fireEvent.keyDown(getInput(), { key: 'Enter' });

  expect(router.push).toHaveBeenCalledWith('/css-basics.html');
  expect(onRequestCloseAction).toHaveBeenCalledTimes(1);
  expect(JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')).toEqual(['css']);
});

test('未入力で定番記事を Enter で開いた場合、語は残さず、閉じる要求を出して記事へ移動する', () => {
  const { onRequestCloseAction } = renderDialog();
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  fireEvent.keyDown(getInput(), { key: 'Enter' });

  expect(router.push).toHaveBeenCalledWith('/popular-1.html');
  expect(onRequestCloseAction).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem(RECENT_KEY)).toBeNull();
});

test('記事のリンクを押した場合、引いた語を最近の検索へ残して閉じる要求を出す', () => {
  vi.useFakeTimers();
  const { onRequestCloseAction } = renderDialog();
  typeQuery('css');
  const [link] = getOptions();
  // 既定の動作を止めずに click しない。テストのページ自体が移動するため
  link.addEventListener('click', (event) => event.preventDefault());

  fireEvent.click(link);

  expect(onRequestCloseAction).toHaveBeenCalledTimes(1);
  expect(JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')).toEqual(['css']);
});

test('選択中の最近の検索で Enter を押した場合、その語を入力欄に入れてすぐ検索し、記事へは移動しない', () => {
  localStorage.setItem(RECENT_KEY, JSON.stringify(['css']));
  renderDialog();
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  fireEvent.keyDown(getInput(), { key: 'Enter' });

  expect(getInput().value).toBe('css');
  expect(getOptionTexts()).toEqual(['CSS の基礎', 'React と CSS の設計']);
  expect(router.push).not.toHaveBeenCalled();
});

test('最近の検索をクリックした場合、その語で検索し直し、入力欄に焦点を戻す', () => {
  localStorage.setItem(RECENT_KEY, JSON.stringify(['next.js']));
  renderDialog();
  const chip = screen.getByRole('option', { name: 'next.js' });
  chip.focus();

  fireEvent.click(chip);

  expect(getInput().value).toBe('next.js');
  expect(getOptionTexts()).toEqual(['Next.js 入門']);
  expect(document.activeElement).toBe(getInput());
});

test('結果が 0 件の最近の検索をクリックした場合も、入力欄に焦点を戻す', () => {
  localStorage.setItem(RECENT_KEY, JSON.stringify(['zzqqxx']));
  renderDialog();
  const chip = screen.getByRole('option', { name: 'zzqqxx' });
  chip.focus();

  fireEvent.click(chip);

  expect(screen.getByText('zzqqxx').closest('p')?.textContent).toBe('「zzqqxx」に一致する記事はありません');
  expect(document.activeElement).toBe(getInput());
});

test('Esc を押した場合、閉じる要求を出す', () => {
  const { onRequestCloseAction } = renderDialog();

  fireEvent.keyDown(getInput(), { key: 'Escape' });

  expect(onRequestCloseAction).toHaveBeenCalledTimes(1);
});

test('IME の変換中のキーは、操作として扱わない', () => {
  vi.useFakeTimers();
  const { onRequestCloseAction } = renderDialog();
  typeQuery('css');

  fireEvent.keyDown(getInput(), { key: 'Enter', isComposing: true });
  fireEvent.keyDown(getInput(), { key: 'Enter', keyCode: 229 });
  fireEvent.keyDown(getInput(), { key: 'Escape', isComposing: true });
  fireEvent.keyDown(getInput(), { key: 'ArrowDown', isComposing: true });

  expect(router.push).not.toHaveBeenCalled();
  expect(onRequestCloseAction).not.toHaveBeenCalled();
  expect(getSelectedId()).toBeNull();
});

test('IME の変換中は、入力が 300ms 止まるまで途中のかなで検索しない', () => {
  vi.useFakeTimers();
  renderDialog();

  fireEvent.compositionStart(getInput());
  fireEvent.change(getInput(), { target: { value: 'ふ' } });
  act(() => {
    vi.advanceTimersByTime(299);
  });
  fireEvent.change(getInput(), { target: { value: 'フック' } });
  act(() => {
    vi.advanceTimersByTime(299);
  });
  expect(screen.getByRole('listbox', { name: '検索の候補' })).toBeDefined();

  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(getOptionTexts()).toEqual(['フックの設計']);
});

// 確定の input が compositionend の前に届くブラウザ（Chrome・Safari）と、後に届くブラウザ（Firefox）がある
test.each([
  ['前', false],
  ['後', true],
])(
  'IME の変換を確定した場合、確定の input が compositionend の%sに届いても、待たずに検索する',
  (_label, isInputLast) => {
    vi.useFakeTimers();
    renderDialog();
    const input = getInput();
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: 'ふっく' } });

    if (!isInputLast) fireEvent.change(input, { target: { value: 'フック' } });
    fireEvent.compositionEnd(input);
    if (isInputLast) fireEvent.change(input, { target: { value: 'フック' } });

    expect(getOptionTexts()).toEqual(['フックの設計']);
    expect(getSelectedId()).toBeNull();
  },
);

test('IME の変換中の Esc は、dialog 既定の閉じ方まで止める', () => {
  renderDialog();

  // fireEvent は、preventDefault されたときに false を返す
  expect(fireEvent.keyDown(getInput(), { key: 'Escape', isComposing: true })).toBe(false);
});

test('マウスが行の上で動いても、選択を動かさない', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');
  const [, second] = getOptions();
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  fireEvent.mouseEnter(second);
  fireEvent.mouseMove(second);

  expect(getSelectedId()).toBe('search-result-css-basics');
});

function stubRect(element: Element, top: number, bottom: number) {
  element.getBoundingClientRect = () => ({
    top,
    bottom,
    height: bottom - top,
    left: 0,
    right: 100,
    width: 100,
    x: 0,
    y: top,
    toJSON: () => ({}),
  });
}

test('選んだ行が一覧の下にはみ出す場合、一覧自体をスクロールして見せる', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');
  const list = screen.getByRole('listbox');
  // 代入しない。この一覧はスクロールできる高さが無く、代入しても 0 のままになるため
  vi.spyOn(list, 'scrollTop', 'get').mockReturnValue(100);
  stubRect(list, 0, 200);
  stubRect(getOptions()[0], 220, 260);
  scrollTo.mockClear();

  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  expect(scrollTo).toHaveBeenCalledWith({ top: 160, behavior: 'auto' });
});

test('一覧が自分ではスクロールしない低い画面でも、選んだ行を外側のスクロールで見える位置へ動かす', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');
  stubRect(screen.getByRole('listbox'), 0, 200);
  stubRect(getOptions()[0], 40, 80);
  scrollTo.mockClear();
  scrollIntoView.mockClear();

  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  expect(scrollTo).not.toHaveBeenCalled();
  expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
});

test('最近の検索の語を ↓ で選んだ場合も、その語を見える位置へ動かす', () => {
  localStorage.setItem(RECENT_KEY, JSON.stringify(['css']));
  renderDialog();
  scrollIntoView.mockClear();

  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  expect(scrollIntoView.mock.contexts).toHaveLength(1);
  expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole('option', { name: 'css' }));
});

test('選択が外れた場合、一覧を先頭へ戻す', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });
  scrollTo.mockClear();

  fireEvent.change(getInput(), { target: { value: 'react' } });

  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
});

test('何も選んでいなくても、結果が入れ替わった場合、一覧を先頭へ戻す', () => {
  vi.useFakeTimers();
  renderDialog();
  typeQuery('css');
  scrollTo.mockClear();

  typeQuery('react');

  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
});

test('検索した語を、時刻つきで sessionStorage に保存する', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  renderDialog();

  fireEvent.change(getInput(), { target: { value: 'css' } });

  expect(JSON.parse(sessionStorage.getItem(STATE_KEY) ?? 'null')).toEqual({ query: 'css', timestamp: Date.now() });
});

test('保存された語がある場合、開いたときに入力欄へ戻し、結果を計算し直す', () => {
  sessionStorage.setItem(STATE_KEY, JSON.stringify({ query: 'css', timestamp: Date.now() }));
  renderDialog();

  expect(getInput().value).toBe('css');
  expect(getOptionTexts()).toEqual(['CSS の基礎', 'React と CSS の設計']);
  expect(getSelectedId()).toBeNull();
});

test('保存された語がある場合、入力欄の語を全て選択して開く', () => {
  sessionStorage.setItem(STATE_KEY, JSON.stringify({ query: 'css', timestamp: Date.now() }));
  renderDialog();

  expect(getInput().selectionStart).toBe(0);
  expect(getInput().selectionEnd).toBe('css'.length);
});

test('保存された語がある場合、エンジンの読み込みが済むのを待って結果を出す', async () => {
  sessionStorage.setItem(STATE_KEY, JSON.stringify({ query: 'css', timestamp: Date.now() }));
  const finishLoading = stubEngineLoading();
  renderDialog();

  expect(getInput().value).toBe('css');
  expect(screen.queryByRole('listbox')).toBeNull();

  await finishLoading();

  expect(getOptionTexts()).toEqual(['CSS の基礎', 'React と CSS の設計']);
});

test('復元した語は、開き直すたびに保存し直して期限を延ばす', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  sessionStorage.setItem(STATE_KEY, JSON.stringify({ query: 'css', timestamp: Date.now() - 20 * MINUTE }));

  renderDialog();

  expect(JSON.parse(sessionStorage.getItem(STATE_KEY) ?? 'null')).toEqual({ query: 'css', timestamp: Date.now() });
});

test.each([
  ['30 分を超えた', { query: 'css', timestamp: Date.now() - 31 * MINUTE }],
  ['語が空の', { query: '', timestamp: Date.now() }],
  ['語が文字列でない', { query: 1, timestamp: Date.now() }],
  ['時刻が無い', { query: 'css' }],
])('%s保存値の場合、復元せず、保存した値を捨てる', (_label, saved) => {
  sessionStorage.setItem(STATE_KEY, JSON.stringify(saved));
  renderDialog();

  expect(getInput().value).toBe('');
  expect(screen.getByRole('listbox', { name: '検索の候補' })).toBeDefined();
  expect(sessionStorage.getItem(STATE_KEY)).toBeNull();
});

test('記事を開いた場合、引いた語を最近の検索の先頭へ足して localStorage に保存する', () => {
  vi.useFakeTimers();
  localStorage.setItem(RECENT_KEY, JSON.stringify(['Next.js']));
  renderDialog();
  typeQuery('css');
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  fireEvent.keyDown(getInput(), { key: 'Enter' });

  expect(JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')).toEqual(['css', 'Next.js']);
});

test('大文字小文字・全角半角だけが違う語は、重複させず先頭へ移す', () => {
  vi.useFakeTimers();
  localStorage.setItem(RECENT_KEY, JSON.stringify(['Next.js', 'ＣＳＳ']));
  renderDialog();
  typeQuery('css');
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  fireEvent.keyDown(getInput(), { key: 'Enter' });

  expect(JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')).toEqual(['css', 'Next.js']);
});

test('最近の検索が上限（5 件）を超える場合、古い語から落とす', () => {
  vi.useFakeTimers();
  localStorage.setItem(RECENT_KEY, JSON.stringify(['a', 'b', 'c', 'd', 'e']));
  renderDialog();
  typeQuery('css');
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  fireEvent.keyDown(getInput(), { key: 'Enter' });

  expect(JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')).toEqual(['css', 'a', 'b', 'c', 'd']);
});

test('開いた後に別のタブが語を保存していた場合、その語を失わずに足す', () => {
  vi.useFakeTimers();
  renderDialog();
  localStorage.setItem(RECENT_KEY, JSON.stringify(['別のタブの語']));
  typeQuery('css');
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });

  fireEvent.keyDown(getInput(), { key: 'Enter' });

  expect(JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')).toEqual(['css', '別のタブの語']);
});

test('Esc などの cancel が届いた場合、dialog 既定の閉じ方を止めて、閉じる要求を出す', () => {
  const { onRequestCloseAction, onClosedAction } = renderDialog();
  const cancel = new Event('cancel', { cancelable: true });

  fireEvent(getDialog(), cancel);

  expect(cancel.defaultPrevented).toBe(true);
  expect(onRequestCloseAction).toHaveBeenCalledTimes(1);
  expect(onClosedAction).not.toHaveBeenCalled();
});

test('背景（dialog 自身）を押した場合は閉じる要求を出し、中を押した場合は出さない', () => {
  const { onRequestCloseAction } = renderDialog();

  fireEvent.click(getInput());
  expect(onRequestCloseAction).not.toHaveBeenCalled();

  fireEvent.click(getDialog());
  expect(onRequestCloseAction).toHaveBeenCalledTimes(1);
});

test('閉じるボタンを押した場合、閉じる要求を出す', () => {
  const { onRequestCloseAction } = renderDialog();

  fireEvent.click(screen.getByRole('button', { name: '検索を閉じる' }));

  expect(onRequestCloseAction).toHaveBeenCalledTimes(1);
});

test('cancel を止められず dialog が先に閉じた場合も、閉じ終えを直接知らせず、閉じる要求を出す', () => {
  const { onRequestCloseAction, onClosedAction } = renderDialog();
  getDialog().removeAttribute('open');

  fireEvent(getDialog(), new Event('close'));

  expect(onRequestCloseAction).toHaveBeenCalledTimes(1);
  expect(onClosedAction).not.toHaveBeenCalled();
});

function startClosingTransition() {
  const transition = Promise.withResolvers<Animation>();
  runningAnimations = [{ finished: transition.promise }];

  return transition;
}

// renderDialog を使わない。rerender で isClosing だけを変えて、同じ dialog を描き直すため
function createDialogElement({
  isClosing,
  onClosedAction = vi.fn(),
  onRequestCloseAction = vi.fn(),
}: Pick<ComponentProps<typeof SearchDialog>, 'isClosing'> &
  Partial<Pick<ComponentProps<typeof SearchDialog>, 'onClosedAction' | 'onRequestCloseAction'>>) {
  return (
    <SearchDialog
      isClosing={isClosing}
      isInstant={false}
      onClosedAction={onClosedAction}
      onRequestCloseAction={onRequestCloseAction}
      popularPosts={[{ slug: 'popular-1', title: '人気の記事' }]}
    />
  );
}

test('閉じる途中になった場合、dialog をすぐ閉じ、閉じる遷移が終わってから閉じ終えたことを知らせる', async () => {
  const transition = startClosingTransition();
  const { onClosedAction } = renderDialog({ isClosing: true });

  expect(closeDialog).toHaveBeenCalledTimes(1);
  expect(onClosedAction).not.toHaveBeenCalled();

  // Chrome は最後まで進んだ遷移も、display が none になった時点で AbortError として終える
  await act(async () => transition.reject(new DOMException('', 'AbortError')));

  expect(onClosedAction).toHaveBeenCalledTimes(1);
});

test('閉じる遷移の途中で開き直した場合、閉じ終えたことを知らせず、同じ dialog を開き直して入力欄に焦点を置く', async () => {
  const transition = startClosingTransition();
  const onClosedAction = vi.fn();
  const { rerender } = render(createDialogElement({ isClosing: true, onClosedAction }));
  const dialog = getDialog();
  showModal.mockClear();

  rerender(createDialogElement({ isClosing: false, onClosedAction }));
  await act(async () => transition.reject(new DOMException('', 'AbortError')));

  expect(onClosedAction).not.toHaveBeenCalled();
  expect(getDialog()).toBe(dialog);
  expect(showModal).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(getInput());
});

// close は close() のあとのタスクで届くため、その前に開き直すと、開いた dialog に届く
test('閉じる途中に開き直したあとで、閉じたときの close が遅れて届いた場合、閉じる要求を出さない', () => {
  const onRequestCloseAction = vi.fn();
  const { rerender } = render(createDialogElement({ isClosing: true, onRequestCloseAction }));
  rerender(createDialogElement({ isClosing: false, onRequestCloseAction }));

  fireEvent(getDialog(), new Event('close'));

  expect(onRequestCloseAction).not.toHaveBeenCalled();
});

test('検索の実行を待つ間に ↓ と Enter を押した場合、入力した語の結果を開く', () => {
  vi.useFakeTimers();
  renderDialog();

  fireEvent.change(getInput(), { target: { value: 'next.js' } });
  fireEvent.keyDown(getInput(), { key: 'ArrowDown' });
  fireEvent.keyDown(getInput(), { key: 'Enter' });

  expect(router.push).toHaveBeenCalledWith('/nextjs.html');
});

test.each(['shiftKey', 'metaKey', 'ctrlKey', 'altKey'])(
  '%s を伴う移動キーの場合、行を選ばず入力欄の動作に任せる',
  (modifier) => {
    vi.useFakeTimers();
    renderDialog();
    typeQuery('css');

    const isNotPrevented = fireEvent.keyDown(getInput(), { key: 'Home', [modifier]: true });

    expect(isNotPrevented).toBe(true);
    expect(getSelectedId()).toBeNull();
  },
);

test('読み込みに失敗したあと Enter を押した場合、同じ語で読み込み直す', async () => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  loader.engine = null;
  loader.loadSearchEngine.mockRejectedValueOnce(new Error('network error'));
  renderDialog();
  typeQuery('css');
  await act(async () => {});
  expect(screen.getByRole('status').textContent).toBe(SEARCH_LABELS.searchFailed);

  fireEvent.keyDown(getInput(), { key: 'Enter' });
  await act(async () => {});

  expect(loader.loadSearchEngine).toHaveBeenCalledTimes(2);
  expect(getOptionTexts()).toEqual(['CSS の基礎', 'React と CSS の設計']);
});
