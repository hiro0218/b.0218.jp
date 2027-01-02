import { css, cx } from '@/ui/styled';

/**
 * 現在地の文字を太字にしない。ナビの現在地は面だけで示し、文字は 400 のままにするため。
 * 層を background-color で重ねない。現在地の面が background-color を使うため。
 * 影と枠線では区別しない。面と余白で区切るデザインのため、状態の区別も色相を使わず、濃さの差だけにする。
 */
const controlStyle = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--control-min-size);
  min-height: var(--control-min-size);
  color: var(--colors-gray-900);
  border-radius: var(--radii-md);

  &[aria-current='page'] {
    background-color: var(--colors-current-background);
  }

  &:focus-visible {
    outline: var(--border-widths-medium) solid transparent;
    outline-offset: var(--border-widths-medium);
    box-shadow: var(--focus-ring-shadow);
  }
`;

/**
 * アイコンだけのボタンで、stateLayerControl と一緒に付ける。マウスの画面でも 44px を保つ。
 * min-width と min-height を書かない。同じ property を持つ stateLayerControl と合成すると、適用順が定まらないため。
 */
export const iconOnlyControl = css`
  --control-min-size: var(--sizes-touch-target);
`;

/**
 * 自分の面（background-color）を持つ要素に重ねる。
 * 重ねる側の class に background-image を持たせない。
 * 層は background-image で重なる。同じ property を持つ class と合成した場合、適用順が定まらないため。
 */
export const stateLayer = css`
  background-image: linear-gradient(var(--state-layer-color), var(--state-layer-color));

  &:hover {
    --state-layer-color: var(--state-layer-hover-color);
  }

  &:active {
    --state-layer-color: var(--state-layer-active-color);
  }
`;

export const stateLayerControl = cx(stateLayer, controlStyle);
