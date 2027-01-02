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
import { disclosurePanel } from '@/ui/styled/components/disclosurePanel';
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
        className={cx(followingSurface, disclosurePanel)}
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

// 開いている間の面を、hover の層だけに任せない。ポインターが離れると面が消え、開いているかをアイコンの形でしか見分けられなくなるため。
const toggleStyle = css`
  &[aria-expanded='true'] {
    background-color: var(--colors-current-background);
  }

  @media (--isDesktop) {
    display: none;
  }
`;

const Nav = styled.nav`
  display: flex;

  /* 開いたナビの面を、灰色だけにして影を外さない。ヘッダーの下の斜めの帯と同じ濃さになり、帯の上で縁が消えるため。
     面・影・角・余白・項目の間隔を、UI/DropdownMenu/styles.ts の Content と片方だけ変えない。同じ見た目のパネルとしてそろえている。
     配置の指定を、開いている間（[data-expanded='true']）に絞らない。閉じる動きの間に static へ戻り、ヘッダーの行の中へ落ちるため */
  @media not all and (--isDesktop) {
    position: absolute;
    top: calc(100% + var(--spacing-100));
    right: 0;
    z-index: var(--z-index-base);
    flex-direction: column;
    min-width: 160px;

    /* ページをスクロールして、ヘッダーごとパネルを隠す形にしない。開いたまま下の項目を選べず、隠れると閉じる操作もできないため。
       パネルの端でページへスクロールを連鎖させない（overscroll-behavior）。連鎖するとヘッダーが隠れ、パネルごと消えるため */
    max-height: calc(100dvh - var(--sizes-header) - var(--spacing-200));
    padding: var(--spacing-75);
    overflow-y: auto;
    overscroll-behavior: contain;
    outline: var(--floating-surface-outline);
    background-color: var(--colors-white);
    border-radius: var(--radii-sm);
    box-shadow: var(--shadows-md);
    transform-origin: top right;

    > a {
      justify-content: flex-start;
      border-radius: var(--radii-sm);
    }

    /* & だけで書かない。followingSurface の指定と詳細度が並び、どちらが勝つかが CSS の出力順で決まるため */
    &:is(nav)::after {
      border-radius: var(--radii-sm);
    }

    /* inert（disclosurePanel）だけで隠さない。サーバーは画面幅を知らず、inert を付けられないため、読み込みの途中に一瞬現れる。
       [data-expanded='false'] まで隠さない。inert を付け忘れても隠れて見え、気づけないため */
    &:not([data-expanded='true'], [data-expanded='false']) {
      display: none;
    }
  }

  @media (--isDesktop) {
    --navigation-link-gap: var(--spacing-100);
    position: relative;
    gap: var(--navigation-link-gap);
    align-items: center;
  }
`;
