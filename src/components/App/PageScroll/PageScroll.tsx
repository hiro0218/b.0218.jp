'use client';

import { CaretLineUpIcon } from '@phosphor-icons/react/dist/csr/CaretLineUp';
import { useState } from 'react';
import { useHeaderVisibility, useIsScrolledPast } from '@/components/App/useHeaderVisibility';
import { Tooltip } from '@/components/UI/Tooltip';
import { MAIN_CONTENT_ID } from '@/constants';
import { getScrollBehavior } from '@/lib/browser/smoothScroll';
import { styled } from '@/ui/styled';

const SHOW_AFTER_SCROLL_PX = 120;

// Root は先頭付近と読み進めている間、visibility: hidden になる。
// クリック元のボタン自身にフォーカスを残そうとすると、その非表示化に巻き込まれてブラウザが
// フォーカスを document.body へ落としてしまう。skip-link と同じ着地点（メインコンテンツ先頭）へ
// 明示的に移し、キーボード操作後の位置を見失わせない。
const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: getScrollBehavior() });
  document.getElementById(MAIN_CONTENT_ID)?.focus({ preventScroll: true });
};

// 下へ読み進めている間は出さない。本文やコードのコピーのボタンの上に重なるため。
// scroll-driven animation（animation-timeline）では出し入れしない。対応しないブラウザや、動きを減らす設定で
// animation ごと外れると、先頭から出てしまう。スクロールの方向も見られないため
export const PageScroll = () => {
  const isHeaderShown = useHeaderVisibility();
  const isScrolled = useIsScrolledPast(SHOW_AFTER_SCROLL_PX);
  const [isFloating, setIsFloating] = useState(false);

  return (
    <Root data-is-shown={isHeaderShown && isScrolled}>
      <Tooltip position="top" text="ページトップへ">
        <Button
          aria-label="ページトップへ"
          data-floating={isFloating}
          onAnimationEnd={() => setIsFloating(false)}
          onClick={scrollToTop}
          // タッチでは動かさない。押した瞬間に届くので、押している最中にアイコンが消えるため
          onPointerEnter={(event) => {
            if (event.pointerType !== 'touch') setIsFloating(true);
          }}
        >
          <CaretLineUpIcon />
        </Button>
      </Tooltip>
    </Root>
  );
};

const Root = styled.div`
  position: fixed;
  right: var(--spacing-400);
  bottom: var(--spacing-400);
  z-index: var(--z-index-base);
  visibility: hidden;
  opacity: 0;

  &[data-is-shown='true'] {
    visibility: visible;
    opacity: 1;
  }

  @media (prefers-reduced-motion: no-preference) {
    transition:
      opacity var(--transition-slow),
      visibility var(--transition-slow);
  }
`;

// 円の大きさは、アイコン + padding ではなく押せる大きさ（44px）で決め、幅によらず 44px で固定する。
// padding で囲むと、アイコンの大きさ（デスクトップ 16px、モバイル 24px）に引きずられて、円が 48px・56px へ動くため
const Button = styled.button`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--sizes-touch-target);
  height: var(--sizes-touch-target);
  padding: 0;
  color: var(--colors-gray-900);
  cursor: pointer;
  border: none;
  border-radius: var(--radii-full);
  isolation: isolate;

  /* 面をボタン自身に描かない。押下で縮めると、アイコンと押せる範囲まで縮むため */
  &::before {
    /* inherit を外さない。この変数は継承しない登録なので、ボタンの hover と押下の色が面に届かなくなるため */
    --state-layer-color: inherit;

    position: absolute;
    inset: 0;
    z-index: -1;
    content: '';
    /* 半透明の面（gray-a）にしない。本文に重なると下の文字が透け、アイコンと重なって読めなくなるため */
    background-color: var(--colors-gray-100);
    background-image: linear-gradient(var(--state-layer-color), var(--state-layer-color));
    border-radius: inherit;
  }

  &:hover {
    --state-layer-color: var(--state-layer-hover-color);
  }

  &:active {
    --state-layer-color: var(--state-layer-active-color);
  }

  @media (prefers-reduced-motion: no-preference) {
    &::before {
      transition: transform var(--transition-fast);
    }

    &:active::before {
      transform: scale(0.96);
    }
  }

  svg {
    --desktop-size: calc(var(--sizes-icon-md) * 0.5);
    --mobile-size: calc(var(--sizes-icon-lg) * 0.5);

    width: var(--mobile-size);
    height: var(--mobile-size);
    color: inherit;

    @media (--isDesktop) {
      width: var(--desktop-size);
      height: var(--desktop-size);
    }
  }

  /* :hover の間だけ動かさない。途中でポインタが外れると最初の位置へ跳び、乗せ直すたびに最初からやり直すため */
  &[data-floating='true'] {
    @media (prefers-reduced-motion: no-preference) {
      svg {
        animation: floatingFade var(--durations-slow) var(--easings-ease-out-expo) 0s;
      }
    }
  }
`;
