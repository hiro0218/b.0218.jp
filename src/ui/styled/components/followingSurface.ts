import { css } from '@/ui/styled';

/**
 * 項目を直下の子に持つ要素（ol・nav など）に付ける。hover・押下・キーボードの焦点がある項目へ、1 枚の面が滑って移る。
 * - 付ける要素は position を static 以外にし、`::after` を他の用途に使わない
 * - 項目には stateLayer か stateLayerControl を付ける。anchor positioning に未対応の環境では、その面が代わりに出る
 * - 項目の間に、どの項目にも当たらない隙間を残さない。ポインターが隙間を通ると面が消え、次の項目へ滑らないため
 */
export const followingSurface = css`
  isolation: isolate;

  @supports (anchor-scope: --following-surface-item) and (position-anchor: --following-surface-item) and
    (top: anchor(top)) and (width: anchor-size(width)) and selector(:has(*)) {
    anchor-scope: --following-surface-item;

    /* 項目が無い間は opacity: 0 で置いておかず、display: none で消す。置いておくと、最初の hover で面が先頭の項目から滑ってくるため */
    &::after {
      position: absolute;
      top: anchor(top, 0);
      left: anchor(left, 0);
      z-index: -1;
      display: none;
      width: anchor-size(width, 0);
      height: anchor-size(height, 0);
      position-anchor: --following-surface-item;
      pointer-events: none;
      content: '';
      background-color: var(--state-layer-hover-color);
      border-radius: var(--radii-md);
      transition:
        top var(--transition-slow),
        left var(--transition-slow),
        width var(--transition-slow),
        height var(--transition-slow),
        background-color var(--transition-fast),
        opacity var(--transition-fast);

      /* none にしない。面の色と濃さまで即座に切り替わり、ほかの hover の面とそろわなくなるため */
      @media (prefers-reduced-motion: reduce) {
        transition:
          background-color var(--transition-fast),
          opacity var(--transition-fast);
      }
    }

    &:has(> :is(:hover, :active), :focus-visible)::after {
      display: block;
    }

    /* :focus-visible では現れるときに薄くしない。Chrome は焦点を移す途中で、どの項目にも焦点が無いスタイルを一度計算するため、Tab のたびに面が消えて現れ直し、点滅する */
    &:has(> :hover)::after {
      @starting-style {
        opacity: 0;
      }
    }

    &:has(> :active)::after {
      background-color: var(--state-layer-active-color);
    }

    /* hover 中は、hover した項目以外を追随の基準にしない。キーボードの焦点が別の項目に残っていると、hover を無視してその項目へ追随するため */
    & > :hover,
    &:not(:has(> :hover)) > :is(:active, :focus-visible, :has(:focus-visible)) {
      anchor-name: --following-surface-item;
    }

    /* & > :hover と短く書かない。項目の stateLayer と詳細度が並び、どちらが勝つかが CSS の出力順で決まるため。
       層を background-image: none で消さない。離れた項目に hover の色のままの層が戻り、薄れながら残って見えるため */
    &:has(> :hover) > :hover,
    &:has(> :active) > :active {
      --state-layer-color: transparent;
    }
  }
`;
