import { css } from '@/ui/styled';

/**
 * `link-style--hover-effect` の class と一緒に付ける。hover の面（::before）はその class が描き、ここでは面の形（円）と、`data-active='true'` のときに面を強制して出す指定（IconButton だけが使う）、無効のときに面を出さない指定、押下で面を縮める指定だけを決める。
 * IconButton（`<button>`）と IconLink（`<a>`）が共有する。
 */
export const iconControl = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--sizes-touch-target);
  height: var(--sizes-touch-target);
  color: var(--colors-gray-900);
  cursor: pointer;
  background-color: transparent;
  border: none;
  border-radius: var(--radii-full);
  transition: none;

  &::before {
    border-radius: var(--radii-full);
  }

  /* 無効のボタンを、有効なボタンと同じ濃さのままにせず、hover の面も出さない。どちらも、押せるように見えるため */
  &:disabled {
    cursor: not-allowed;
    opacity: 0.4;

    &::before {
      display: none;
    }
  }

  &[data-active='true']::before {
    background-color: var(--colors-current-background);
    opacity: 1;
    transform: scale(1);
  }

  /* ボタン自身を縮めない。アイコンと押せる範囲まで縮むため */
  @media (prefers-reduced-motion: no-preference) {
    &:active::before {
      transform: scale(0.96);
      transition:
        transform var(--transition-fast),
        opacity var(--durations-fast);
    }
  }
`;
