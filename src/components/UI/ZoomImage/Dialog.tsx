'use client';

import { useDialog } from '@react-aria/dialog';
import { FocusScope } from '@react-aria/focus';
import type { ReactNode, RefObject } from 'react';
import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { css } from '@/ui/styled';

// 閉じたあとも、濃淡が消えるまで top layer に残す（overlay・display の allow-discrete）。中身はすぐ隠し、クリックも背後へ通す。
// 位置・大きさ・UA 既定の白地と枠の打ち消しを [open] の中に置かない。閉じて残る間に白地と枠の箱が画面を覆い、
// overlay の無い Safari・Firefox では top layer を出た箱が position: fixed でなくなり、文書の高さを変えるため
const dialogStyle = css`
  position: fixed;
  width: 100dvw;
  max-width: none;
  height: 100dvh;
  max-height: none;
  padding: 0;
  margin: 0;
  overflow: hidden;
  background-color: transparent;
  border: 0;
  transition:
    overlay var(--durations-slower) allow-discrete,
    display var(--durations-slower) allow-discrete;

  &::backdrop {
    cursor: zoom-out;
    background-color: var(--colors-overlay-backgrounds);
    opacity: 0;
    transition: opacity var(--durations-slower) var(--easings-ease-out-quint);
  }

  &[open]::backdrop {
    opacity: 1;

    @starting-style {
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &::backdrop {
      transition: none;
    }
  }

  &[open] {
    display: grid;
    place-items: center;
  }

  &:not([open]) {
    display: none;
    pointer-events: none;

    & > * {
      visibility: hidden;
    }
  }
`;

const dialogImageButtonStyle = css`
  display: block;
  max-width: 100%;
  max-height: 100%;
  padding: 0;
  cursor: zoom-out;
  background-color: transparent;
  border: 0;

  &:focus-visible {
    outline: var(--border-widths-medium) solid var(--colors-focus-ring);
    outline-offset: 2px;
  }
`;

const dialogImageStyle = css`
  display: block;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
`;

interface DialogProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
  dialogImgRef: RefObject<HTMLImageElement | null>;
  isOpen: boolean;
  src: string;
  alt?: string;
  imageSize: { width: number; height: number } | null;
  onClose: (options?: { forced?: boolean }) => void;
}

export function Dialog({ dialogRef, dialogImgRef, isOpen, imageSize, src, alt, onClose }: DialogProps): ReactNode {
  const { dialogProps } = useDialog({ 'aria-label': alt || '画像のズーム表示' }, dialogRef);
  const cancelRequested = useRef(false);

  // FocusScope の autoFocus={isOpen} を使わず、開いたときのフォーカスは showModal に任せる。
  // FocusScope は最初の描画の値しか読まず、Dialog は先読みで閉じたまま描画されるため、autoFocus は効かない。
  return createPortal(
    <FocusScope contain={isOpen} restoreFocus>
      <dialog
        {...dialogProps}
        className={dialogStyle}
        // cancelable でない cancel を、ほかの閉じる操作と同じに扱わない。preventDefault が効かず、この直後にブラウザが dialog を閉じる。
        // 閉じる前の 2 回目の cancel は、cancelable でも止めずにブラウザに閉じさせる。Chrome は 2 回目も cancelable で送ることがあり、
        // 止めると、2 回押した Esc が開く遷移を最後まで流す
        onCancel={(e) => {
          const forced = !e.cancelable || cancelRequested.current;
          if (!forced) {
            e.preventDefault();
            cancelRequested.current = true;
          }
          onClose({ forced });
        }}
        onClose={() => {
          cancelRequested.current = false;
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        // Enter・Space で背景のクリックと同じに閉じる。子要素からバブリングしたキーは無視する
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
            e.preventDefault();
            onClose();
          }
        }}
        ref={dialogRef}
      >
        <button aria-label="閉じる" className={dialogImageButtonStyle} onClick={() => onClose()} type="button">
          <img
            alt={alt}
            className={dialogImageStyle}
            height={imageSize?.height}
            loading="eager"
            ref={dialogImgRef}
            src={src}
            width={imageSize?.width}
          />
        </button>
      </dialog>
    </FocusScope>,
    document.body,
  );
}
