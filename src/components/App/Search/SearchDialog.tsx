'use client';

import { XIcon } from '@phosphor-icons/react/dist/csr/X';
import { useDialog } from '@react-aria/dialog';
import { FocusScope } from '@react-aria/focus';
import { type MouseEvent, type SyntheticEvent, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SEARCH_LABELS } from '@/components/App/Search/constants';
import type { PopularPost } from '@/components/App/Search/types';
import { ICON_SIZE_XS } from '@/ui/iconSizes';
import { styled } from '@/ui/styled';
import { stateLayer } from '@/ui/styled/components/stateLayerControl';
import { EmptyState } from './SearchDialog/EmptyState';
import { Footer } from './SearchDialog/Footer';
import { Header } from './SearchDialog/Header';
import { Listbox } from './SearchDialog/Listbox';
import { Summary } from './SearchDialog/Summary';
import { truncateQuery } from './SearchDialog/truncateQuery';
import { useSearch } from './SearchDialog/useSearch';

type Props = {
  popularPosts: PopularPost[];
  /** 閉じる途中。dialog はすぐに閉じ、閉じる遷移が終わるまで描画したままにする。false に戻すと、同じ dialog を開き直す */
  isClosing: boolean;
  /** 開閉を動かさず、即座に切り替える。ショートカットで開いたときに渡す */
  isInstant: boolean;
  /** 閉じる操作（Esc・戻る・背景・閉じるボタン・記事を開く）の要求。閉じる途中への移行は呼び出し側が行う */
  onRequestCloseAction: () => void;
  /** 閉じる遷移が終わったとき。呼び出し側がこのダイアログを外す */
  onClosedAction: () => void;
};

/** 打鍵ごとに入れ替わる件数を、そのまま読み上げない。入力が止まり、最後の語の結果が出るまで、前の文を保つ */
function useSettledMessage(message: string, isSettled: boolean): string {
  const [settledMessage, setSettledMessage] = useState(message);
  if (isSettled && settledMessage !== message) setSettledMessage(message);

  return settledMessage;
}

export function SearchDialog({ popularPosts, isClosing, isInstant, onRequestCloseAction, onClosedAction }: Props) {
  const id = useId();
  const labelledId = `${id}-labelled`;
  const describedId = `${id}-described`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const search = useSearch({ popularPosts, inputRef, onRequestClose: onRequestCloseAction });

  const { dialogProps } = useDialog(
    {
      'aria-labelledby': labelledId,
      'aria-describedby': describedId,
    },
    dialogRef,
  );

  const notifyClosed = useEffectEvent(onClosedAction);

  // 閉じる遷移の終わりまで dialog を開いたままにしない。モーダルのままだと、その間の背後のクリックが背景に吸われ、検索ボタンも押せない。
  // 終わりを animationend や時間で待たない。名前や時間の写しが CSS と食い違い、開き直しで遷移が逆向きになると来ないため
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isClosing) return;

    dialog.close();
    let isReopened = false;
    // Promise.all で待たない。Chrome は最後まで進んだ遷移も、display が none になった時点で取り消し（AbortError）として終えるため、知らせ損なう。
    // 開き直しで取り消された遷移は、isReopened で見分ける
    void Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished)).then(() => {
      if (!isReopened) notifyClosed();
    });

    return () => {
      isReopened = true;
    };
  }, [isClosing]);

  // 焦点は、開く前には置かない。閉じた dialog（display: none）の中では focus() が何も起きない。
  // 焦点を showModal() に任せない。showModal() は木の順で最初に焦点を取れる要素へ移す。
  // 画面が低く外側の面がスクロールすると、Chrome はその箱を先に取り、入力欄に打てなくなる。
  // 開いていれば開き直さない。開発時の StrictMode は、この effect を続けて 2 回実行するため
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const input = inputRef.current;
    if (!dialog || !input || isClosing) return;
    if (!dialog.open) dialog.showModal();
    input.focus({ preventScroll: true });
    // 復元した語を、末尾にカーソルを置いただけにしない。新しい語を打つと前回の語に続いて入り、先に消さないと検索し直せないため
    input.select();
  }, [isClosing]);

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) {
      search.close();
    }
  };

  // cancel（Esc・Android の戻る操作）を既定のままにしない。既定だと dialog だけが閉じ、
  // 開閉の状態（SearchProvider の status）が「開いている」まま残り、検索ボタンでも「/」でも開き直せなくなるため。
  // Esc のキー入力だけでは処理しない（useSearch のキー操作）。入力欄と一覧の外の Esc は届かず、戻る操作は keydown を伴わないため
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    search.close();
  };

  // 開いている dialog に届いた close を閉じる要求にしない。close は close() のあとのタスクで遅れて届き、
  // 閉じる途中に開き直していると、開き直したダイアログをすぐ閉じてしまうため
  const handleClose = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (!event.currentTarget.open) onRequestCloseAction();
  };

  const count = search.state.kind === 'results' ? search.state.results.length : null;
  const hasFailed = search.state.kind === 'error';
  // 結果を待っている間（loading）と、未入力のとき（候補を出していて、検索結果は無い）は、「0 件」と読み上げない
  const resultMessage =
    count === null ? '' : `${count}件の検索結果が見つかりました。「${truncateQuery(search.query)}」の検索結果です。`;
  const statusMessage = useSettledMessage(hasFailed ? SEARCH_LABELS.searchFailed : resultMessage, search.isSettled);
  // 0 件のときは、フッター（キー操作の案内）を出さない。選ぶ行が無いため。
  // 結果を待っている間（loading）は、次の手（Google 検索）を出さない。0 件と決まっていないため
  const hasNoResults = count === 0;
  const hasList = search.rows.length > 0;

  return createPortal(
    // 閉じる途中まで焦点を閉じ込めない。閉じ込めると、閉じる遷移の間に背後を押しても、焦点がダイアログへ引き戻される
    <FocusScope contain={!isClosing} restoreFocus>
      <Dialog
        {...dialogProps}
        data-instant={isInstant}
        onCancel={handleCancel}
        onClick={handleBackdropClick}
        // 閉じ終えを直接知らせない。cancel を止められないとき（連続した Esc など）も、ほかの閉じ方と同じく閉じる遷移を見せてから外す
        onClose={handleClose}
        onFocus={search.handleFocus}
        ref={dialogRef}
      >
        <h2 className="sr-only" id={labelledId}>
          {SEARCH_LABELS.searchTitle}
        </h2>
        <p className="sr-only" id={describedId}>
          {SEARCH_LABELS.searchDescription}
        </p>
        <Surface>
          <Header
            activeDescendantId={search.activeDescendantId}
            hasList={hasList}
            inputRef={inputRef}
            listId={search.listId}
            onClear={search.clear}
            onCompositionEnd={search.handleCompositionEnd}
            onCompositionStart={search.handleCompositionStart}
            onKeyDown={search.handleKeyDown}
            onValueChange={search.changeInput}
            value={search.inputValue}
          />
          <SearchMain aria-label={SEARCH_LABELS.siteSearch}>
            <div aria-atomic="true" aria-live="polite" className="sr-only" role="status">
              {statusMessage}
            </div>

            {search.mode === 'results' ? <Summary count={count} hasFailed={hasFailed} query={search.query} /> : null}

            {hasList ? (
              <Listbox
                focusedIndex={search.focusedIndex}
                listId={search.listId}
                listRef={search.listRef}
                mode={search.mode}
                onKeyDown={search.handleKeyDown}
                onPostSelect={search.selectPost}
                onRecentSelect={search.searchRecent}
                query={search.query}
                rows={search.rows}
                setRowRef={search.setRowRef}
              />
            ) : null}

            {hasNoResults ? (
              <EmptyState searchQuery={search.query} />
            ) : (
              <Footer hasList={hasList} hasSelection={search.focusedIndex >= 0} searchQuery={search.query} />
            )}
          </SearchMain>
        </Surface>
        {/* 入力欄の中には置かず、ダイアログの右上の角にはみ出させ、形も円にする。入力欄の中の「キーワードを消す」と取り違えるため */}
        <CloseButton aria-label={SEARCH_LABELS.closeDialog} className={stateLayer} onClick={search.close} type="button">
          <XIcon aria-hidden="true" height={ICON_SIZE_XS} width={ICON_SIZE_XS} />
        </CloseButton>
      </Dialog>
    </FocusScope>,
    document.body,
  );
}

// 面・角丸・切り取り（overflow）は、dialog 自体に持たせず、内側の Surface に持たせる。dialog 自体で切り取ると、角にはみ出す閉じるボタンが見えなくなるため。
// 縦の位置は、dialog 既定の縦中央寄せにせず、上に固定する。中央寄せだと、件数が変わるたびに高さが変わり、入力欄の上端が上下に動くため
const Dialog = styled.dialog`
  --search-dialog-max-height: 80dvh;
  --search-dialog-top: calc((100dvh - var(--search-dialog-max-height)) / 2);
  --search-content-max-height: 55dvh;
  --search-close-size: var(--sizes-touch-target);
  --search-close-overhang: var(--spacing-300);
  --search-dialog-transition: var(--transition-normal);

  position: fixed;
  top: var(--search-dialog-top);
  width: var(--sizes-container-md);
  max-height: var(--search-dialog-max-height);
  padding: 0;
  margin-block: 0;
  overflow: visible;
  pointer-events: none;
  background-color: transparent;
  border: none;
  isolation: isolate;
  opacity: 0;
  transform: scale3d(0.95, 0.95, 0.95);
  /* keyframes で開閉しない。keyframes は最初のフレームから始まるため、開く途中に閉じると、一度開き切った姿へ跳んでから閉じる */
  transition:
    opacity var(--search-dialog-transition),
    transform var(--search-dialog-transition),
    overlay var(--search-dialog-transition) allow-discrete,
    display var(--search-dialog-transition) allow-discrete;

  @media (max-height: 20rem) {
    --search-content-max-height: none;
  }

  &[open] {
    --search-dialog-transition: var(--transition-slow);

    pointer-events: auto;
    opacity: 1;
    transform: scale3d(1, 1, 1);

    @starting-style {
      opacity: 0;
      transform: scale3d(0.95, 0.95, 0.95);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    transform: none;
    transition:
      opacity var(--search-dialog-transition),
      overlay var(--search-dialog-transition) allow-discrete,
      display var(--search-dialog-transition) allow-discrete;

    &[open] {
      transform: none;
    }
  }

  /* 閉じる途中の背景にクリックを受けさせない。dialog を閉じても、遷移の間は背景が画面を覆い、背後へのクリックを吸う */
  &::backdrop {
    pointer-events: none;
    cursor: pointer;
    background-color: var(--colors-overlay-backgrounds);
    opacity: 0;
    transition: opacity var(--search-dialog-transition);
  }

  &[open]::backdrop {
    pointer-events: auto;
    opacity: 1;

    @starting-style {
      opacity: 0;
    }
  }

  /* ショートカットで開いたときは動かさない。キーボードの操作の結果を遅らせるため。
     [open] の並びを省かない。上の &[open] と詳細度が並び、どちらが勝つかが CSS の出力順で決まるため */
  &[data-instant='true'],
  &[open][data-instant='true'] {
    --search-dialog-transition: 0s;
  }
`;

// 影と枠線は使わない。
// 常にこの面全体をスクロールさせる形にはしない。一覧も自分の max-height でスクロールし、画面が低いと二重になるため。
// 低い画面でも一覧だけを縮める形にはしない。入力欄が 2 行に折り返す狭い画面では、一覧が 16px になり結果が読めないため
const Surface = styled.div`
  display: flex;
  flex-direction: column;
  max-height: inherit;
  overflow: auto;
  color: var(--colors-gray-900);
  outline: var(--floating-surface-outline);
  background-color: var(--colors-body-background);
  border-radius: var(--radii-md);

  @media (max-height: 20rem) {
    display: block;
  }
`;

const SearchMain = styled.search`
  display: flex;
  flex-direction: column;
  overflow: hidden;
`;

// 背景は主の操作の黒にしない。補助の操作のため。
// stateLayerControl は再利用しない。面（background-color）と角丸（円）が違い、2 つの class が同じ property を持つと適用順が定まらないため
const CloseButton = styled.button`
  position: absolute;
  top: calc(var(--search-close-overhang) * -1);
  right: calc(var(--search-close-overhang) * -1);
  display: grid;
  place-items: center;
  width: var(--search-close-size);
  height: var(--search-close-size);
  color: var(--colors-gray-900);
  cursor: pointer;
  background-color: var(--colors-body-background);
  border-radius: var(--radii-full);

  &:focus-visible {
    outline: var(--border-widths-medium) solid transparent;
    outline-offset: var(--border-widths-medium);
    box-shadow: var(--focus-ring-shadow);
  }
`;
