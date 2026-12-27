'use client';
import { ListIcon } from '@phosphor-icons/react/dist/csr/List';
import { XIcon } from '@phosphor-icons/react/dist/csr/X';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { NavigationLink } from '@/components/App/NavigationLink';
import { NAVIGATION_LINKS } from '@/components/App/navigationLinks';
import { BREAKPOINT } from '@/constants';
import { useDisclosure } from '@/hooks/useDisclosure';
import { ICON_SIZE_XS } from '@/ui/iconSizes';
import { css, cx, styled } from '@/ui/styled';
import { followingSurface } from '@/ui/styled/components/followingSurface';
import { iconOnlyControl, stateLayerControl } from '@/ui/styled/components/stateLayerControl';

const NAVIGATION_ID = 'header-navigation';
const DESKTOP_QUERY = `(min-width: ${BREAKPOINT}px)`;

function subscribeDesktop(onChange: () => void) {
  const mediaQuery = window.matchMedia(DESKTOP_QUERY);
  mediaQuery.addEventListener('change', onChange);
  return () => mediaQuery.removeEventListener('change', onChange);
}

const getDesktopSnapshot = () => window.matchMedia(DESKTOP_QUERY).matches;
// サーバーでは inert を付けない側（デスクトップ）とみなす。モバイルの閉じたパネルは display: none なので、付けずに描いても焦点は入らない
const getServerDesktopSnapshot = () => true;

export function Navigation() {
  const { isExpanded, rootProps, triggerRef, collapse, toggle } = useDisclosure();
  const isDesktop = useSyncExternalStore(subscribeDesktop, getDesktopSnapshot, getServerDesktopSnapshot);

  // デスクトップ幅になった時点で state をリセットする
  // リセットしないと、モバイルで開いたままデスクトップ幅を経由してモバイル幅に戻した際、
  // 操作していないのにパネルが開いた状態で再出現する
  useEffect(() => {
    if (isDesktop) collapse();
  }, [isDesktop, collapse]);

  // 開閉の属性は、モバイル幅で開いたあとにだけ付け、デスクトップ幅で外す。常に付けると、デスクトップ幅から縮めた直後に、閉じたパネルが現れてから消えるため
  const [hasOpened, setHasOpened] = useState(false);
  const nextHasOpened = !isDesktop && (hasOpened || isExpanded);
  if (hasOpened !== nextHasOpened) setHasOpened(nextHasOpened);

  const ToggleIcon = isExpanded ? XIcon : ListIcon;

  return (
    <Root {...rootProps}>
      <button
        aria-controls={NAVIGATION_ID}
        aria-expanded={isExpanded}
        aria-label={isExpanded ? 'ナビゲーションを閉じる' : 'ナビゲーションを開く'}
        className={cx(stateLayerControl, iconOnlyControl, toggleStyle)}
        onClick={toggle}
        ref={triggerRef}
        type="button"
      >
        <ToggleIcon height={ICON_SIZE_XS} width={ICON_SIZE_XS} />
      </button>
      {/* 閉じたパネルを CSS の pointer-events や interactivity で止めない。前者は Tab の焦点を止めず、後者は Safari と Firefox が未対応で、
          閉じる動きの間（display を保つ間）に項目へ焦点が入るため。デスクトップでは常に表示するので inert にしない */}
      <Nav
        aria-label="ヘッダー"
        className={followingSurface}
        data-expanded={hasOpened ? isExpanded : undefined}
        id={NAVIGATION_ID}
        inert={!isExpanded && !isDesktop}
      >
        {NAVIGATION_LINKS.map(({ title, href }) => (
          <NavigationLink href={href} key={href} onClick={collapse}>
            {title}
          </NavigationLink>
        ))}
      </Nav>
    </Root>
  );
}

const Root = styled.div`
  position: relative;
  display: flex;
  align-items: center;
`;

const toggleStyle = css`
  @media (--isDesktop) {
    display: none;
  }
`;

const Nav = styled.nav`
  display: none;
  gap: var(--navigation-link-gap);

  /* 開いたナビは、枠線や影を使わず、面（gray-75）で本文と区別する。
     配置の指定を [data-expanded='true'] の中に置かない。閉じる動きの間に static へ戻り、ヘッダーの行の中へ落ちるため */
  @media not all and (--isDesktop) {
    --navigation-link-gap: var(--spacing-75);
    position: absolute;
    top: calc(100% + var(--spacing-200));
    right: 0;
    z-index: var(--z-index-base);
    flex-direction: column;
    min-width: 160px;

    /* ページをスクロールして、ヘッダーごとパネルを隠す形にしない。開いたまま下の項目を選べず、隠れると閉じる操作もできないため。
       パネルの端でページへスクロールを連鎖させない（overscroll-behavior）。連鎖するとヘッダーが隠れ、パネルごと消えるため */
    max-height: calc(100dvh - var(--sizes-header) - var(--spacing-200));
    padding: var(--spacing-100);
    overflow-y: auto;
    overscroll-behavior: contain;
    background-color: var(--colors-gray-75);
    border-radius: var(--radii-md);
    opacity: 0;
    transform: scale(0.95);
    transform-origin: top right;

    /* keyframes で開閉しない。開く途中に閉じると、最初のフレームへ跳んでから閉じるため。
       transition を属性の外に置かない。開いていないナビも、デスクトップ幅から縮めると動くため。
       transition-behavior は shorthand の後に置く（先に置くと shorthand が normal に戻す）。
       Firefox は display の遷移に未対応で、閉じるときは動かずに消える */
    &[data-expanded='true'],
    &[data-expanded='false'] {
      transition:
        opacity var(--transition-normal),
        transform var(--transition-normal),
        display var(--transition-normal);
      transition-behavior: allow-discrete;

      @media (prefers-reduced-motion: reduce) {
        transform: none;
        transition-property: opacity, display;
      }
    }

    > a {
      justify-content: flex-start;
    }

    &[data-expanded='true'] {
      display: flex;
      opacity: 1;
      transform: scale(1);

      @starting-style {
        opacity: 0;
        transform: scale(0.95);
      }
    }
  }

  @media (--isDesktop) {
    --navigation-link-gap: var(--spacing-100);
    position: relative;
    display: inline-flex;
    align-items: center;
  }
`;
