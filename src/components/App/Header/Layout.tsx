'use client';

import { type ReactNode, useSyncExternalStore } from 'react';

import { useHeaderVisibility } from '@/components/App/useHeaderVisibility';
import { css, styled } from '@/ui/styled';

type Props = {
  children: ReactNode;
};

// マウントを effect の中の setState で判定しない。描画をもう 1 回連鎖させるため（react/set-state-in-effect）。
// サーバーとハイドレーションでは false、ハイドレーションのあとに true になる
const emptySubscribe = () => () => {};
const getMountedSnapshot = () => true;
const getServerSnapshot = () => false;

// 中身（ロゴ・ナビ・検索）は import せず、Header（Server Component）から children で受ける。ここは client の境界で、import すると中身まで client になるため
export function Layout({ children }: Props) {
  const isMounted = useSyncExternalStore(emptySubscribe, getMountedSnapshot, getServerSnapshot);
  const isHeaderShown = useHeaderVisibility();

  return (
    <div className={underlineStyle}>
      <Header data-is-hide={!isHeaderShown} data-is-mounted={isMounted}>
        {children}
      </Header>
    </div>
  );
}

const underlineStyle = css`
  height: var(--sizes-header);
`;

const Header = styled.header`
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  z-index: var(--z-index-header);
  height: var(--sizes-header);
  pointer-events: none;
  transition:
    transform var(--transition-slow),
    opacity var(--transition-slow);
  will-change: transform, opacity;

  @media (prefers-reduced-motion: reduce) {
    transition: opacity var(--transition-slow);
  }

  /* 帯は塗らない。塗ると、先頭では body の斜めの帯が隠れる。スクロールで戻して本文の上に重なったときは、本文が隠れる。
     空いた部分ではクリックを受けない。受けると、見えている本文を押せなくなる。
     pointer-events は子へ継承されるため、クリックを受ける要素の指定はここに集め、ロゴ・ナビ・検索には書かない */
  a,
  button,
  nav {
    pointer-events: auto;
  }

  &[data-is-mounted='true'] {
    opacity: 1;
    transform: translateY(0);

    /* 中に焦点（:focus-visible）があるあいだは隠さない。隠したままロゴ・ナビ・検索へ Tab で入ると、焦点の位置が画面に出ないため */
    &[data-is-hide='true']:not(:has(:focus-visible)) {
      opacity: 0;
      transform: translateY(-100%);

      /* 動きを減らす設定では、薄れ終えてから画面の外へ移す。先に移すと、薄れる様子が見えず、突然消えるため */
      @media (prefers-reduced-motion: reduce) {
        transition:
          opacity var(--transition-slow),
          transform 0s var(--durations-slow);
      }
    }
  }
`;
