'use client';

import type { RefObject } from 'react';
import { useLayoutEffect, useRef, useState } from 'react';

/** 実寸の幅か高さがこの値(px)以上の画像だけをズームできる */
const MIN_IMAGE_SIZE = 100;

/** base/index.css の ::view-transition-*(zoom-image) と対応する固定名。modal で同時に 1 つしか開かないため instance ごとの一意化は不要である */
const VIEW_TRANSITION_NAME = 'zoom-image';

type ZoomElements = {
  sourceImg: HTMLImageElement;
  dialog: HTMLDialogElement;
  dialogImg: HTMLImageElement;
};

function naturalSizeOf(img: HTMLImageElement) {
  return { height: img.naturalHeight, width: img.naturalWidth };
}

/**
 * from の画像の名前を to の画像へ移しながら、update で dialog を開閉する。名前は「old」と「new」のスナップショットを対応させる。
 * View Transitions API が無い環境では、update の直後に onSettled を呼ぶ
 */
function transitImage(from: HTMLImageElement, to: HTMLImageElement, update: () => void, onSettled: () => void) {
  if (!document.startViewTransition) {
    update();
    onSettled();
    return;
  }

  from.style.viewTransitionName = VIEW_TRANSITION_NAME;

  const transition = document.startViewTransition(() => {
    from.style.viewTransitionName = '';
    to.style.viewTransitionName = VIEW_TRANSITION_NAME;
    update();
  });
  void transition.finished.then(onSettled, onSettled);
}

/**
 * showModal / close を try/catch で囲まない。dialog が DOM から外れた状態でしか投げず、この hook は
 * dialogRef が付いている間しか呼ばない。jsdom に dialog のメソッドが無い問題は、テスト側でスタブして解く。
 */
export function useImageZoom(imgRef: RefObject<HTMLImageElement | null>) {
  const [imageSize, setImageSize] = useState<ReturnType<typeof naturalSizeOf> | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogImgRef = useRef<HTMLImageElement>(null);
  const isTransitioning = useRef(false);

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
  const findElements = (): ZoomElements | null => {
    const sourceImg = imgRef.current;
    const dialog = dialogRef.current;
    const dialogImg = dialogImgRef.current;

    return !isTransitioning.current && sourceImg && dialog && dialogImg ? { sourceImg, dialog, dialogImg } : null;
  };

  // 遷移の後は、閉じた dialog に isOpen を合わせる。cancel を経ずに dialog が閉じられた場合（CloseWatcher の強制 close など）も同じ
  const settle = ({ sourceImg, dialog, dialogImg }: ZoomElements) => {
    isTransitioning.current = false;
    sourceImg.style.viewTransitionName = '';
    dialogImg.style.viewTransitionName = '';
    if (!dialog.open) setIsOpen(false);
  };

  const transit = (elements: ZoomElements, from: HTMLImageElement, to: HTMLImageElement, update: () => void) => {
    isTransitioning.current = true;
    transitImage(from, to, update, () => settle(elements));
  };

  const open = () => {
    const elements = findElements();
    if (!elements || elements.dialog.open) return;

    transit(elements, elements.sourceImg, elements.dialogImg, () => {
      elements.dialog.showModal();
      setIsOpen(true);
    });
  };

  const close = () => {
    const elements = findElements();
    if (!elements) return;

    if (!elements.dialog.open) {
      settle(elements);
      return;
    }

    transit(elements, elements.dialogImg, elements.sourceImg, () => elements.dialog.close());
  };

  return { dialogRef, dialogImgRef, imageSize, canZoom, isOpen, open, close, handleImageLoad };
}
