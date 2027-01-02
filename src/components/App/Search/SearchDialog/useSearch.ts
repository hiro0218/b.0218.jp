import { useRouter } from 'next/navigation';
import {
  type CompositionEvent,
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
  startTransition,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { SearchResult } from '@/components/App/Search/engine';
import { getLoadedSearchEngine, loadSearchEngine } from '@/components/App/Search/engineLoader';
import { isImeComposing } from '@/components/App/Search/keyboard';
import type { PopularPost, SearchMode, SearchOption } from '@/components/App/Search/types';
import { useTimeout } from '@/hooks/useTimeout';
import { getLocalStorage, setLocalStorage } from '@/lib/browser/safeLocalStorage';
import { getSessionStorage, removeSessionStorage, setSessionStorage } from '@/lib/browser/safeSessionStorage';
import { normalizeSearchToken } from '@/lib/search';
import { isObject } from '@/lib/utils/isObject';
import { isStringArray } from '@/lib/utils/isStringArray';
import { convertPostSlugToPath } from '@/lib/utils/url';

/**
 * 入力が止まったとみなすまでの時間。件数の読み上げと、すぐには検索しない入力（変換中・検索データの読み込み前）の検索は、入力が止まるまで待つ。
 * 結果の表示は待たせない
 */
const DEBOUNCE_MS = 300;

const SEARCH_STATE_KEY = 'search-state';
const SEARCH_STATE_EXPIRY_MS = 30 * 60 * 1000;

const RECENT_SEARCHES_KEY = 'recent-searches';
const MAX_RECENT_SEARCHES = 5;

/** PageUp・PageDown で送る行数 */
const PAGE_ROWS = 10;

function readSavedQuery(): string {
  const saved = getSessionStorage(SEARCH_STATE_KEY);
  if (saved === null) return '';

  if (
    !isObject(saved) ||
    typeof saved.query !== 'string' ||
    saved.query === '' ||
    typeof saved.timestamp !== 'number' ||
    !Number.isFinite(saved.timestamp) ||
    Date.now() - saved.timestamp > SEARCH_STATE_EXPIRY_MS
  ) {
    removeSessionStorage(SEARCH_STATE_KEY);
    return '';
  }

  return saved.query;
}

function readRecentQueries(): string[] {
  const stored = getLocalStorage(RECENT_SEARCHES_KEY);
  return isStringArray(stored) ? stored.slice(0, MAX_RECENT_SEARCHES) : [];
}

// 画面の state を元に新しい一覧を作らない。別のタブが保存した語を、開いた時点の古い一覧で上書きして失う。書き込みの直前に読み直す
function rememberQuery(query: string) {
  const key = normalizeSearchToken(query);
  const next = [query, ...readRecentQueries().filter((recent) => normalizeSearchToken(recent) !== key)].slice(
    0,
    MAX_RECENT_SEARCHES,
  );

  setLocalStorage(RECENT_SEARCHES_KEY, next);
}

/** 未入力のときは候補、エンジンの読み込みを待っている間は loading、読み込みに失敗したら error */
type SearchState =
  | { kind: 'suggestions' }
  | { kind: 'loading'; query: string }
  | { kind: 'error'; query: string }
  | { kind: 'results'; query: string; results: SearchResult[] };

function toSearchState(query: string): SearchState {
  if (query === '') return { kind: 'suggestions' };

  const engine = getLoadedSearchEngine();
  return engine ? { kind: 'results', query, results: engine.search(query) } : { kind: 'loading', query };
}

type RowMove = (current: number, last: number) => number | null;

const ROW_MOVES = new Map<string, RowMove>([
  // 末尾の ↓ で先頭へ戻らない。↓ を押し続けたとき、末尾で止まらずに先頭へ飛ぶと、一覧の終わりが分からなくなるため
  ['ArrowDown', (current, last) => Math.min(current + 1, last)],
  // 何も選んでいないときの ↑ は、入力欄のカーソル移動に任せる。先頭の ↑ は、選択を外して入力欄へ戻す
  ['ArrowUp', (current) => (current >= 0 ? current - 1 : null)],
  ['PageDown', (current, last) => Math.min(current + PAGE_ROWS, last)],
  // 何も選んでいないときの PageUp は、↑ と同じく何もしない
  ['PageUp', (current) => (current >= 0 ? Math.max(current - PAGE_ROWS, 0) : null)],
  ['Home', () => 0],
  ['End', (_current, last) => last],
]);

const hasModifierKey = (event: KeyboardEvent): boolean =>
  event.shiftKey || event.metaKey || event.ctrlKey || event.altKey;

const toRecentOption = (query: string, index: number): SearchOption => ({
  kind: 'recent',
  id: `search-recent-${index}`,
  query,
});

const toPostOption = ({ slug, title, matchedTag }: SearchResult): SearchOption => ({
  kind: 'post',
  id: `search-result-${slug}`,
  slug,
  title,
  matchedTag,
});

function scrollRowIntoView(list: HTMLElement, row: HTMLElement) {
  const styles = getComputedStyle(list);
  const listRect = list.getBoundingClientRect();
  const rowRect = row.getBoundingClientRect();
  const upperEdge = listRect.top + (Number.parseFloat(styles.scrollPaddingBlockStart) || 0);
  const lowerEdge = listRect.bottom - (Number.parseFloat(styles.scrollPaddingBlockEnd) || 0);
  const offset = rowRect.top < upperEdge ? rowRect.top - upperEdge : Math.max(0, rowRect.bottom - lowerEdge);

  if (offset !== 0) list.scrollTo({ top: list.scrollTop + offset, behavior: 'auto' });

  // 一覧のスクロールだけにしない。低い画面（SearchDialog の 20rem 以下）は、一覧が自分ではスクロールせず、外側の面がスクロールする。
  // scrollIntoView だけにしない。行の scroll-margin と一覧の scroll-padding が重なり、↑↓ で選んだ行が端から止まる位置が 8px から 16px に変わる
  row.scrollIntoView({ block: 'nearest' });
}

/**
 * 画面に見せる選択。焦点が入力欄と一覧の外（消すボタン・Google 検索・閉じるボタン）にあるあいだは、選択を見せない。
 * Enter がそのボタンを押すのに、行の選択表示と「Enter 開く」の案内が残り、行が開くように見えるため。
 * 選択そのものは消さない。Shift+Tab で入力欄へ戻ったとき、選んでいた行から続けられるようにする
 */
function useShownIndex(
  focusedIndex: number,
  inputRef: RefObject<HTMLInputElement | null>,
  listRef: RefObject<HTMLDivElement | null>,
) {
  const [isFocusOutside, setIsFocusOutside] = useState(false);

  const handleFocus = ({ target }: FocusEvent<HTMLElement>) => {
    setIsFocusOutside(target !== inputRef.current && !listRef.current?.contains(target));
  };

  return { shownIndex: isFocusOutside ? -1 : focusedIndex, handleFocus };
}

// rows の順を、描画の順（最近の検索 → 記事）と変えない。変えると、↑↓ で移る順が見た目の順とずれる
function toRows(state: SearchState, recentQueries: string[], popularPosts: PopularPost[]): SearchOption[] {
  if (state.kind === 'suggestions') {
    return [...recentQueries.map(toRecentOption), ...popularPosts.map(toPostOption)];
  }

  return state.kind === 'results' ? state.results.map(toPostOption) : [];
}

type UseSearchOptions = {
  popularPosts: PopularPost[];
  inputRef: RefObject<HTMLInputElement | null>;
  /** 実際に閉じるのは呼び出し側で、閉じるアニメーションのあと */
  onRequestClose: () => void;
};

export function useSearch({ popularPosts, inputRef, onRequestClose }: UseSearchOptions) {
  const listId = useId();
  const router = useRouter();
  const timeout = useTimeout();
  const listRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<number, HTMLElement>());
  const isComposingRef = useRef(false);

  // 保存済みの語（前回の検索・最近の検索）を、開いている間に読み直さない。ダイアログは開くたびに mount し直されるので、初期化の 1 回だけ読めば足りる
  const [recentQueries] = useState(readRecentQueries);
  const [restoredQuery] = useState(readSavedQuery);
  const [inputValue, setInputValue] = useState(restoredQuery);
  const [state, setState] = useState(() => toSearchState(restoredQuery));
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [isTyping, setIsTyping] = useState(false);
  const { shownIndex, handleFocus } = useShownIndex(focusedIndex, inputRef, listRef);

  const query = state.kind === 'suggestions' ? '' : state.query;
  const results = state.kind === 'results' ? state.results : null;
  const pendingQuery = state.kind === 'loading' ? state.query : null;
  const mode: SearchMode = state.kind === 'suggestions' ? 'suggestions' : 'results';
  const rows = toRows(state, recentQueries, popularPosts);
  // 表示中の結果が、入力欄の語にまだ追いついていない
  const isPending = inputValue.trim() !== query;

  useEffect(() => {
    if (pendingQuery === null) return;

    let isStale = false;
    // isStale だけで見分けない。打ち足した語の更新が描画を待つ間に読み込みが終わると、cleanup がまだ走っておらず、古い語の結果が後から上書きするため
    const settle = (next: SearchState) =>
      setState((current) => (current.kind === 'loading' && current.query === pendingQuery ? next : current));

    loadSearchEngine()
      .then((engine) => {
        if (!isStale) settle({ kind: 'results', query: pendingQuery, results: engine.search(pendingQuery) });
      })
      .catch((error) => {
        console.error('Failed to load search engine:', error);
        if (!isStale) settle({ kind: 'error', query: pendingQuery });
      });

    return () => {
      isStale = true;
    };
  }, [pendingQuery]);

  useEffect(() => {
    if (query !== '') setSessionStorage(SEARCH_STATE_KEY, { query, timestamp: Date.now() });
  }, [query]);

  // 結果の先頭を自動で選ばない。自動で選ぶと、入力の途中で入れ替わる結果の先頭を、Enter が開いてしまうため。↓ か Enter を押したときに初めて結果へ入る。
  // results を依存配列から外さない。何も選んでいないまま結果が入れ替わっても、一覧を先頭へ戻す契機にしているため
  useLayoutEffect(() => {
    listRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [results]);

  useLayoutEffect(() => {
    if (focusedIndex === -1) {
      listRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    const row = rowRefs.current.get(focusedIndex);
    if (!listRef.current || !row) return;

    inputRef.current?.focus({ preventScroll: true });
    scrollRowIntoView(listRef.current, row);
  }, [focusedIndex, inputRef]);

  const commit = (value: string, { selectsFirst = false } = {}) => {
    const trimmed = value.trim();
    const next = toSearchState(trimmed);

    timeout.cancel();
    setIsTyping(false);
    setState(next);
    // 読み込み待ち（loading）では先頭を選ばない。結果が届いた時点で、押していない Enter の分まで先頭が選ばれるため
    setFocusedIndex(selectsFirst && next.kind === 'results' ? 0 : -1);
    if (trimmed === '') removeSessionStorage(SEARCH_STATE_KEY);

    return next;
  };

  const changeInput = (value: string) => {
    setInputValue(value);

    const trimmed = value.trim();
    if (trimmed === '') {
      commit('');
      return;
    }

    if (trimmed !== query) setFocusedIndex(-1);
    setIsTyping(true);

    // 実行済みの語へ戻ったときも、更新を省かない。まだ描画していない古い語の結果が後から出て、入力欄と食い違うため。
    // 同じ語の結果が出ていれば、置き換えない。空白を足しただけで、一覧が先頭へ戻るため
    const search = () => {
      const next = toSearchState(trimmed);
      startTransition(() =>
        setState((current) => {
          const isShown = (current.kind === 'results' || current.kind === 'error') && current.query === trimmed;
          return isShown ? current : next;
        }),
      );
    };

    // 変換中は、打鍵ごとに途中のかなで結果を入れ替えない。
    // 検索データが無いうちも、打鍵ごとに検索しない。読み込みに失敗すると、打鍵の数だけ読み込み直すため
    const waitsForPause = isComposingRef.current || getLoadedSearchEngine() === null;
    // 急ぎの更新にしない。結果の描画が終わるまで、次の打鍵が入力欄に出ないため
    if (!waitsForPause) search();

    timeout.schedule(() => {
      setIsTyping(false);
      if (waitsForPause) search();
    }, DEBOUNCE_MS);
  };

  const handleCompositionStart = () => {
    isComposingRef.current = true;
  };

  // 確定の検索を input だけに任せない。compositionend の後に input が届かないブラウザがあるため
  const handleCompositionEnd = (event: CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    changeInput(event.currentTarget.value);
  };

  // クリックで行へ移った焦点を、行に残さない。続けて打てなくなるため
  const replaceInput = (value: string) => {
    setInputValue(value);
    commit(value);
    inputRef.current?.focus({ preventScroll: true });
  };

  const close = () => {
    timeout.cancel();
    // 入力中のまま閉じない。閉じる途中に開き直すと同じ state を使い続け、次の入力まで件数を読み上げないため
    setIsTyping(false);
    onRequestClose();
  };

  // ここで移動しない。クリックは Link が、Enter は router.push が移動するため
  const selectPost = () => {
    if (query !== '') rememberQuery(query);
    close();
  };

  const activateRow = (row: SearchOption | undefined) => {
    // 何も選んでいない Enter で、記事を開かない。結果が入力に追いつく前に押したかどうかで、まだ見ていない結果の先頭が開くかどうかが変わるため。
    // 検索して先頭の行を選ぶところまでにし、次の Enter で開く
    if (!row) {
      commit(inputValue, { selectsFirst: true });
      return;
    }

    switch (row.kind) {
      case 'recent':
        replaceInput(row.query);
        break;
      case 'post':
        selectPost();
        router.push(convertPostSlugToPath(row.slug));
        break;
      default:
        row satisfies never;
    }
  };

  const setRowRef = (index: number, element: HTMLElement | null) => {
    if (element) {
      rowRefs.current.set(index, element);
    } else {
      rowRefs.current.delete(index);
    }
  };

  const moveSelection = (event: KeyboardEvent<HTMLElement>) => {
    // 修飾キーを伴う操作を行の移動にしない。Shift+Home などの文字の選択ができなくなるため
    const move = hasModifierKey(event) ? undefined : ROW_MOVES.get(event.key);
    if (!move) return;

    // 結果が入力に追いつくまでは、表示中の古い行を動かさない。打った語と関係のない行を Enter が開くため
    const targetRows = isPending ? toRows(commit(inputValue), recentQueries, popularPosts) : rows;
    const nextIndex = move(isPending ? -1 : focusedIndex, targetRows.length - 1);
    // 行が無いときは preventDefault しない。0 件のときに、入力欄の Home・End（カーソルの移動）まで止めると、語を直せなくなるため
    if (nextIndex === null || targetRows.length === 0) return;

    event.preventDefault();
    setFocusedIndex(nextIndex);
  };

  // キー操作を入力欄だけに付けない。クリックで焦点が行へ移ることがあり、そのときにキー操作を受けられなくなる
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (isImeComposing(event.nativeEvent)) {
      // 変換中の Esc を既定のままにしない。ダイアログの cancel が先に走り、変換の取り消しでなく、ダイアログが閉じてしまうため
      if (event.key === 'Escape') event.preventDefault();
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      activateRow(rows[focusedIndex]);
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }

    moveSelection(event);
  };

  return {
    state,
    mode,
    query,
    rows,
    /** 入力が止まり、結果も入力に追いついた */
    isSettled: !isTyping && !isPending,
    focusedIndex: shownIndex,
    activeDescendantId: rows[shownIndex]?.id,
    inputValue,
    listId,
    listRef,
    changeInput,
    clear: () => replaceInput(''),
    close,
    handleCompositionEnd,
    handleCompositionStart,
    handleFocus,
    handleKeyDown,
    searchRecent: replaceInput,
    selectPost,
    setRowRef,
  };
}
