'use client';

import { CaretDownIcon } from '@phosphor-icons/react/dist/ssr/CaretDown';
import { CaretUpIcon } from '@phosphor-icons/react/dist/ssr/CaretUp';
import { Mokuji, type MokujiOption } from 'mokuji.js';
import { usePathname } from 'next/navigation';
import { type RefObject, useEffect, useRef } from 'react';

import { ICON_SIZE_XS } from '@/ui/iconSizes';
import { styled } from '@/ui/styled';
import { HEADER_HEIGHT_PX } from '@/ui/styled/constant';

const MOKUJI_OPTIONS: MokujiOption = {
  anchorType: false,
  anchorLink: true,
  anchorLinkPosition: 'after',
  scrollSpy: true,
  // HEADER_HEIGHT_PX + 36 を、post-content/index.css の scroll-margin-top（ヘッダー + 16px）より小さくしない。
  // 目次のリンクで着地した見出しは、その位置に止まる。下回ると、押した項目が現在地にならない。
  scrollSpyOffset: HEADER_HEIGHT_PX + 36,
};

type Props = {
  refContent: RefObject<HTMLDivElement | null>;
  className?: string;
};

export function PostMokuji({ refContent, className }: Props) {
  const pathname = usePathname();
  const rootRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);

  // pathname は本体で読まない。変わったとき（別の記事へ遷移したとき）に目次を作り直す合図である
  useEffect(() => {
    const root = rootRef.current;
    const details = detailsRef.current;
    const listContainer = listContainerRef.current;
    const content = refContent.current;
    if (!root || !details || !listContainer || !content) {
      return;
    }

    // 目次の作成前は、一覧の入れ物を空にしない。前回の目次は、cleanup の destroy（mokuji.js が一覧と「#」リンクを DOM から取り除く）で消えているため
    const result = Mokuji(content, MOKUJI_OPTIONS);
    // 見出しが 1 つも無い記事（引用の中にしか無い場合も含む）で、mokuji.js は空の目次を作らず undefined を返す。このときは隠す。隠さないと、枠だけが出て、開いても空のままだ
    root.setAttribute('data-visible', String(result !== undefined));
    if (!result) return;

    listContainer.appendChild(result.list);

    // 「#」リンクの名前を「#」のままにしない。読み上げでは行き先が分からないため、見出しの文字を含めた名前にする。
    // 文字は見出しの textContent から取らない。「#」リンク自身の文字が混ざるため、目次の項目から取る（mokuji.js は目次の項目と「#」リンクを同じ見出しの順に作る）。
    const tocLinks = result.list.querySelectorAll('a');
    for (const [index, anchor] of content.querySelectorAll('a[data-mokuji-anchor]').entries()) {
      anchor.setAttribute('aria-label', `「${tocLinks[index].textContent}」へのリンク`);
    }

    // 2 列目に置く配置かどうかは、breakpoint の数値で決めず、下の Root のメディアクエリの適用結果（position: absolute）から読む。数値を足すと二重管理になるため
    const isSideLayout = () => getComputedStyle(root).position === 'absolute';

    // 2 列目に置く配置では、初期値を閉じた状態としない。常時表示のサイドバーとして振る舞うため。
    // Root は pathname ごとに作り直すので、details はここで必ず閉じている
    details.open = isSideLayout();
    // 再計算させずに data-ready を付けない。開いた状態と遷移の指定が同じ再計算に入り、読み手が操作していないのに目次が伸びるため
    details.getBoundingClientRect();
    details.setAttribute('data-ready', '');

    // インライン配置では scrollIntoView を呼ばない。ページ全体がスクロールしてしまうため
    const scrollFollowObserver = new MutationObserver(() => {
      if (!isSideLayout()) return;
      listContainer.querySelector("a[aria-current='true']")?.scrollIntoView({ block: 'nearest' });
    });
    scrollFollowObserver.observe(listContainer, { attributes: true, attributeFilter: ['aria-current'], subtree: true });

    return () => {
      scrollFollowObserver.disconnect();
      result.destroy();
    };
  }, [pathname, refContent]);

  return (
    <Root aria-label="目次" className={className} key={pathname} ref={rootRef}>
      <Details ref={detailsRef}>
        <Summary>
          目次
          <DisclosureIcon>
            <CaretDownIcon data-disclosure="closed" height={ICON_SIZE_XS} width={ICON_SIZE_XS} />
            <CaretUpIcon data-disclosure="open" height={ICON_SIZE_XS} width={ICON_SIZE_XS} />
          </DisclosureIcon>
        </Summary>
        <DetailsContent ref={listContainerRef} />
      </Details>
    </Root>
  );
}

const Root = styled.nav`
  /* 項目の大きさは、列の幅で変えない。16rem 以上の列だけ 16px にすると、項目の間隔が 32 から 36 に変わり、ナビ・タグ・日付（14px）より目次だけが大きく見える */
  font-size: var(--font-sizes-sm);
  line-height: var(--grid-line-height-sm);

  &[data-visible='false'] {
    display: none;
  }

  a {
    position: relative;
    display: flex;
    align-items: center;
    min-height: var(--tap-target);
    padding: var(--spacing-75) var(--spacing-100);
    /* 現在の項目を除き、文字色を主（gray-900）にしない。隣の本文（副）より目次だけが濃く見えるため */
    color: var(--colors-gray-700);
    /* 列を広げない。列の幅は、記事の幅を削らずに余った分で決まるため */
    word-break: auto-phrase;
    border-radius: var(--radii-md);
    isolation: isolate;
    transition:
      color var(--transition-fast),
      var(--state-layer-transition);

    &:hover {
      --state-layer-color: var(--state-layer-hover-color);
    }

    &:active {
      --state-layer-color: var(--state-layer-active-color);
    }

    &[aria-current='true'] {
      color: var(--colors-gray-900);
    }
  }

  /* 面をリンク自身に描かない。押下で縮めると、文字と押せる範囲まで縮むため */
  a::before {
    /* inherit を外さない。この変数は継承しない登録なので、リンクの hover と押下の色が面に届かなくなるため */
    --state-layer-color: inherit;

    position: absolute;
    inset: 0;
    z-index: -1;
    content: '';
    background-image: linear-gradient(var(--state-layer-color), var(--state-layer-color));
    border-radius: inherit;
    transition: background-color var(--transition-fast);
  }

  a[aria-current='true']::before {
    background-color: var(--colors-gray-a-100);
  }

  @media (prefers-reduced-motion: no-preference) {
    a::before {
      transition:
        background-color var(--transition-fast),
        transform var(--transition-fast);
    }

    a:active::before {
      transform: scale(0.98);
    }
  }

  /* position: fixed を使わない。使うと、列の位置を画面の中央から計算し直すことになり、記事の終わりを過ぎてもフッターの上に残るため */
  @media (--isPostTwoColumn) {
    --mokuji-block-offset: calc(var(--sizes-header) + var(--spacing-400));
    --mokuji-summary-block-size: var(--sizes-touch-target);

    /* 目次と PostInner の間に、位置指定の要素を挟まない。inset: 0 と grid-column の基準は、最も近い位置指定の祖先である PostInner（position: relative の格子）のため。
       position: absolute も外さない。PostMokuji の effect が、この値で 2 列目に置く配置かを判定し、開いた状態にして追従スクロールもするため */
    position: absolute;
    inset: 0;
    z-index: var(--z-index-base);
    grid-column: 2 / 3;
  }
`;

const Details = styled.details`
  /* 白い箱と枠線で囲まない。面の濃さは、押せないタグ（postTagAnchor の span）と同じにする。枠線の箱は、タグやコードの面と別の種類の部品に見えるため */
  background-color: var(--colors-gray-a-75);
  background-image: linear-gradient(var(--state-layer-color), var(--state-layer-color));
  border-radius: var(--radii-md);
  transition: var(--state-layer-transition);

  /* 初期値の開きを遷移させない。読み手が操作していないのに目次が伸びるため */
  &:not([data-ready])::details-content {
    transition: none;
  }

  &:not([open]) {
    &:hover {
      --state-layer-color: var(--state-layer-hover-color);
    }
    &:active {
      --state-layer-color: var(--state-layer-active-color);
    }
  }

  &:not([open]) [data-disclosure='closed'],
  &[open] [data-disclosure='open'] {
    opacity: 1;
    transform: scale(1);
  }

  @media (--isPostTwoColumn) {
    position: sticky;
    inset-block-start: var(--mokuji-block-offset);
    /* 列として置くときは面を持たせない。本文の横に面が並ぶと、本文より目次が目立つため */
    background-color: transparent;
    border-radius: 0;

    &:not([open]) {
      &:hover,
      &:active {
        --state-layer-color: transparent;
      }
    }
  }
`;

const DisclosureIcon = styled.div`
  display: grid;
  place-items: center;
  width: var(--sizes-icon-sm);
  height: var(--sizes-icon-sm);

  [data-disclosure] {
    grid-area: 1 / 1;
    opacity: 0;
    transform: scale(0.25);
    transition:
      opacity var(--transition-slow),
      transform var(--transition-slow);

    @media (prefers-reduced-motion: reduce) {
      transform: none;
      transition: opacity var(--transition-slow);
    }
  }
`;

const Summary = styled.summary`
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-block-size: var(--spacing-700);
  padding: 0 var(--spacing-300);
  /* font-weight を 900 にしない。900 はページ見出しだけに使うため */
  font-weight: var(--font-weights-bold);
  cursor: pointer;
  user-select: none;

  /* for Safari */
  &::-webkit-details-marker {
    display: none;
  }

  @media (--isPostTwoColumn) {
    gap: var(--spacing-75);
    justify-content: flex-start;
    min-block-size: var(--mokuji-summary-block-size);
    padding: var(--spacing-75) var(--spacing-100);
    /* 12px・900 にしない。項目（14px）より小さいのに太さだけが強く、目次全体が小さく見えるため */
    font-weight: var(--font-weights-normal);
    color: var(--colors-gray-900);
    letter-spacing: var(--letter-spacings-md);
    background-image: linear-gradient(var(--state-layer-color), var(--state-layer-color));
    border-radius: var(--radii-md);

    &:hover {
      --state-layer-color: var(--state-layer-hover-color);
    }

    &:active {
      --state-layer-color: var(--state-layer-active-color);
    }
  }
`;

const DetailsContent = styled.div`
  & > ol {
    /* 左右を Summary と同じ spacing-300 にしない。項目の padding（spacing-100）が加わり、項目の文字が「目次」の文字より右にずれるため。
       下も spacing-300 にしない。項目の上下の padding が加わり、文字から面の縁までが、下だけ上と左より広くなるため */
    padding: 0 var(--spacing-100) var(--spacing-100);
    margin: 0;
  }

  ol {
    list-style: none;

    li {
      list-style: none;
    }

    ol {
      padding-left: var(--spacing-300);
      margin: 0;
    }
  }

  @media (--isPostTwoColumn) {
    /* 箱の内側の余白を省かない。焦点の枠は項目の外に出るので、省くと overflow の箱の縁で切れる。
       項目の padding を減らして左に寄せない。ホバーの面が、枠の分だけ左に狭くなるため */
    --mokuji-focus-ring-room: var(--focus-ring-width);

    max-block-size: calc(100dvh - var(--mokuji-block-offset) - var(--mokuji-summary-block-size) - var(--spacing-400));
    padding-inline-start: var(--mokuji-focus-ring-room);
    padding-top: var(--spacing-75);
    margin-inline-start: calc(var(--mokuji-focus-ring-room) * -1);
    overflow-y: auto;
    overscroll-behavior: contain;

    & > ol {
      /* overflow-y: auto のスクロールバーとリンクの間に余白を確保する */
      padding: 0 var(--spacing-100) var(--spacing-300) 0;
    }

    a {
      scroll-margin-block: var(--mokuji-focus-ring-room);
    }
  }
`;
