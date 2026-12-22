'use client';

import type { RefObject } from 'react';
import { useLayoutEffect, useRef, useState } from 'react';

/** 実寸の幅か高さがこの値(px)以上の画像だけをズームできる */
const MIN_IMAGE_SIZE = 100;

/** base/index.css の ::view-transition-*(zoom-image) と対応する固定名。modal で同時に 1 つしか開かないため instance ごとの一意化は不要である */
const VIEW_TRANSITION_NAME = 'zoom-image';

function naturalSizeOf(img: HTMLImageElement) {
  return { height: img.naturalHeight, width: img.naturalWidth };
}

type Zoom = 'open' | 'closed';

/** 進行中の遷移。pending は、遷移の最中に受けた最後の開閉の操作で、遷移が終わってから反映する */
type RunningTransition = { pending: Zoom | null; transition: ViewTransition };

/**
 * from の画像の名前を to の画像へ移しながら、update で dialog を開閉する。名前は「old」と「new」のスナップショットを対応させる。
 * View Transitions API が無い環境では、update の直後に onSettled を呼び、null を返す
 */
function transitImage(from: HTMLImageElement, to: HTMLImageElement, update: () => void, onSettled: () => void) {
  if (!document.startViewTransition) {
    update();
    onSettled();
    return null;
  }

  from.style.viewTransitionName = VIEW_TRANSITION_NAME;

  const transition = document.startViewTransition(() => {
    from.style.viewTransitionName = '';
    to.style.viewTransitionName = VIEW_TRANSITION_NAME;
    update();
  });
  void transition.finished.then(onSettled, onSettled);
  return transition;
}

/**
 * showModal / close を try/catch で囲まない。dialog が DOM から外れた状態でしか投げず、遷移の callback では
 * ref を引き直し、取り外されていれば呼ばない。jsdom に dialog のメソッドが無い問題は、テスト側でスタブして解く。
 */
export function useImageZoom(imgRef: RefObject<HTMLImageElement | null>) {
  const [imageSize, setImageSize] = useState<ReturnType<typeof naturalSizeOf> | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogImgRef = useRef<HTMLImageElement>(null);
  const running = useRef<RunningTransition | null>(null);

  const canZoom = imageSize !== null && (imageSize.width >= MIN_IMAGE_SIZE || imageSize.height >= MIN_IMAGE_SIZE);

  const handleImageLoad = () => {
    const img = imgRef.current;
    if (img) setImageSize(naturalSizeOf(img));
  };

  // load だけを待たない。hydration より前に読み込みが終わった画像は load が来ないため、取り付けの時点でも読む。
  // handleImageLoad を依存に入れない。コンパイラの掛からない環境では描画ごとに作り直され、setState と描画を繰り返すため
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth) setImageSize(naturalSizeOf(img));
  }, [imgRef]);

  // 開閉を示す ref を別に持たない。isOpen と dialog.open に続く 3 つ目の写しになり、書き込みの漏れで食い違う
  // canZoom を確かめない。トリガーと Dialog は canZoom のときだけ描画され、Dialog が無ければ下の ref の確認で止まる
  const findElements = () => {
    const sourceImg = imgRef.current;
    const dialog = dialogRef.current;
    const dialogImg = dialogImgRef.current;

    return sourceImg && dialog && dialogImg ? { sourceImg, dialog, dialogImg } : null;
  };

  // 遷移の最中の操作で遷移を逆再生しない。逆再生しても dialog の open と modal は遷移の行き先のまま残り、
  // 見た目の向きと、クリック・Esc を受ける側が食い違う（閉じかけて見えるのに背景がクリックを吸い、開きかけて見えるのに背後の本文が受ける）。
  // 操作は捨てずに預かり、遷移が終わってから反映する
  const zoomTo = (zoom: Zoom) => {
    if (running.current) {
      running.current = { ...running.current, pending: zoom };
      return;
    }

    const elements = findElements();
    if (!elements) return;

    const { sourceImg, dialog, dialogImg } = elements;
    // 行き先と同じなら遷移を始めず、isOpen だけを dialog に合わせる。cancel を経ずに dialog が閉じられた場合（CloseWatcher の強制 close など）も同じ
    if (dialog.open === (zoom === 'open')) {
      setIsOpen(dialog.open);
      return;
    }

    const [from, to] = zoom === 'open' ? [sourceImg, dialogImg] : [dialogImg, sourceImg];
    const transition = transitImage(
      from,
      to,
      () => {
        const current = findElements();
        if (!current) return;

        if (zoom === 'open') current.dialog.showModal();
        else current.dialog.close();
        setIsOpen(zoom === 'open');
      },
      settle,
    );
    running.current = transition && { pending: null, transition };
  };

  function settle() {
    const pending = running.current?.pending ?? null;
    running.current = null;

    const elements = findElements();
    if (!elements) return;

    elements.sourceImg.style.viewTransitionName = '';
    elements.dialogImg.style.viewTransitionName = '';
    setIsOpen(elements.dialog.open);
    if (pending) zoomTo(pending);
  }

  const open = () => zoomTo('open');
  // ブラウザが閉じる場合は、進行中の遷移を最後まで流さない。流すと、閉じた dialog の画像へ向かう拡大が終わりまで再生される
  const close = ({ forced = false }: { forced?: boolean } = {}) => {
    if (forced) running.current?.transition.skipTransition();
    zoomTo('closed');
  };

  return { dialogRef, dialogImgRef, imageSize, canZoom, isOpen, open, close, handleImageLoad };
}
