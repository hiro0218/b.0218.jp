import { useState } from 'react';
import { useTimeout } from '@/hooks/useTimeout';
import { styled } from '@/ui/styled';

const TOAST_DURATION_MS = 2000;

/** Toast に渡す状態と操作を持つ。showToast の引数を省くと、メッセージを initialMessage に戻す */
export function useToast(initialMessage: string) {
  const [message, setMessage] = useState(initialMessage);
  const [isVisible, setIsVisible] = useState(false);
  const { schedule } = useTimeout();

  // 表示中に呼ばれたら、表示時間を延ばす
  const showToast = (overrideMessage?: string) => {
    setMessage(overrideMessage ?? initialMessage);
    setIsVisible(true);
    schedule(() => setIsVisible(false), TOAST_DURATION_MS);
  };

  // 待機中のタイマーを取り消さない。残ったタイマーは後から setIsVisible(false) を呼ぶだけで、すでに非表示なので何も変わらない。
  // 次の showToast は schedule が張り直す。
  const hideToast = () => {
    setIsVisible(false);
  };

  return { showToast, hideToast, message, isVisible };
}

interface ToastProps {
  message: string;
  onHideToast: () => void;
  isVisible: boolean;
}

/**
 * @summary 自動消去トースト通知
 * @see useToast
 */
export function Toast({ message, onHideToast, isVisible }: ToastProps) {
  return (
    <>
      {/* 文言を見た目の要素ごと消さない。退場の動きが空の箱に掛かるため。読み上げは、表示中だけ文言を持つ別の要素が受け持つ */}
      <Root aria-hidden="true" data-visible={isVisible} onClick={onHideToast}>
        {message}
      </Root>
      <span aria-atomic="true" aria-live="polite" className="sr-only" role="status">
        {isVisible ? message : null}
      </span>
    </>
  );
}

const Root = styled.div`
  position: fixed;
  bottom: var(--spacing-100);
  left: var(--spacing-100);
  z-index: var(--z-index-base);
  visibility: hidden;
  padding: var(--spacing-100) var(--spacing-300);
  font-size: var(--font-sizes-sm);
  color: var(--colors-dark-foregrounds);
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
  outline: var(--floating-surface-outline);
  background-color: var(--colors-dark-backgrounds);
  border-radius: var(--radii-sm);
  opacity: 0;
  transform: translateY(100%);
  transition:
    opacity var(--transition-slow),
    transform var(--transition-slow),
    visibility var(--transition-slow);

  @media (prefers-reduced-motion: reduce) {
    transform: none;
    transition:
      opacity var(--transition-slow),
      visibility var(--transition-slow);
  }

  &[data-visible='true'] {
    visibility: visible;
    pointer-events: auto;
    opacity: 1;
    transform: translateY(0);
  }
`;
