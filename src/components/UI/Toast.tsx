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
 * トースト通知コンポーネント。自動消去機能を持つ通知メッセージを表示する。
 * @summary 自動消去トースト通知
 * @see useToast
 */
export function Toast({ message, onHideToast, isVisible }: ToastProps) {
  return (
    <Root aria-atomic="true" aria-live="polite" data-visible={isVisible} onClick={onHideToast} role="status">
      {isVisible ? message : null}
    </Root>
  );
}

const Root = styled.div`
  position: fixed;
  bottom: var(--spacing-100);
  left: var(--spacing-100);
  z-index: var(--z-index-base);
  padding: var(--spacing-100) var(--spacing-300);
  font-size: var(--font-sizes-xs);
  color: var(--colors-dark-foregrounds);
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
  background-color: var(--colors-dark-backgrounds);
  border-radius: var(--radii-sm);
  isolation: isolate;
  opacity: 0;
  transform: translateY(100%);
  transition:
    opacity var(--transition-slow),
    transform var(--transition-slow);

  @media (prefers-reduced-motion: reduce) {
    transform: none;
    transition: opacity var(--transition-slow);
  }

  &[data-visible='true'] {
    pointer-events: auto;
    opacity: 1;
    transform: translateY(0);
  }
`;
