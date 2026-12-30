import { CaretLeftIcon } from '@phosphor-icons/react/dist/ssr/CaretLeft';
import { CaretRightIcon } from '@phosphor-icons/react/dist/ssr/CaretRight';
import { DotsThreeIcon } from '@phosphor-icons/react/dist/ssr/DotsThree';
import Link from 'next/link';
import { ICON_SIZE_XS } from '@/ui/iconSizes';
import { css, styled } from '@/ui/styled';

type PaginationProps = {
  currentPage: number;
  totalPages: number;
  /** URL の規則（1 ページ目の URL の正規化など）は、呼び出し側が決める */
  getPageHref: (page: number) => string;
};

const ARROWS = {
  previous: { Icon: CaretLeftIcon, label: '前のページへ' },
  next: { Icon: CaretRightIcon, label: '次のページへ' },
};

/** スクリーンリーダー向けに、ラベルへ現在のページ番号を含める */
const PaginationArrow = ({
  direction,
  currentPage,
  href,
}: {
  direction: keyof typeof ARROWS;
  currentPage: number;
  href: string | null;
}) => {
  const { Icon, label: action } = ARROWS[direction];
  const label = `${action}（現在${currentPage}ページ）`;
  const icon = <Icon aria-hidden="true" height={ICON_SIZE_XS} width={ICON_SIZE_XS} />;

  if (!href) {
    // span + aria-disabled は generic role で警告になるため、操作不能な矢印は native disabled に任せる。
    return (
      <button aria-label={label} className={paginationControlStyle} disabled type="button">
        {icon}
      </button>
    );
  }

  return (
    <Link aria-label={label} className={paginationControlStyle} href={href} prefetch={false}>
      {icon}
    </Link>
  );
};

const PageNumber = ({ page, href, isCurrent }: { page: number; href: string; isCurrent: boolean }) => {
  if (isCurrent) {
    return (
      <span aria-current="page" className={paginationControlStyle}>
        <span className="sr-only">現在のページ: </span>
        {page}
      </span>
    );
  }

  return (
    <Link aria-label={`${page}ページへ移動`} className={paginationControlStyle} href={href} prefetch={false}>
      {page}
    </Link>
  );
};

function range(start: number, end: number): number[] {
  return Array.from({ length: end - start + 1 }, (_, idx) => idx + start);
}

// 前後の数（siblingCount）を変数にしない。呼び出しは 1 通りで、変数にすると各枠の数を式で求めることになり、読み取りにくい
// 省略の印を 2 つの値に分ける。1 つの値だと、両側に省略がある並びで React の key が重なるため
function getPaginationRange(currentPage: number, totalPages: number): (number | 'ellipsis-start' | 'ellipsis-end')[] {
  if (totalPages <= 6) return range(1, totalPages);
  if (currentPage <= 3) return [...range(1, 5), 'ellipsis-end', totalPages];
  if (currentPage >= totalPages - 3) return [1, 'ellipsis-start', ...range(totalPages - 4, totalPages)];

  return [1, 'ellipsis-start', currentPage - 1, currentPage, currentPage + 1, 'ellipsis-end', totalPages];
}

/**
 * @param currentPage 1 始まりのページ番号
 */
export function ArchivePagination({ currentPage, totalPages, getPageHref }: PaginationProps) {
  if (totalPages < 2) {
    return null;
  }

  const previousHref = currentPage > 1 ? getPageHref(currentPage - 1) : null;
  const nextHref = currentPage < totalPages ? getPageHref(currentPage + 1) : null;

  return (
    <PaginationNav aria-label="ページネーション">
      <div aria-atomic="true" aria-live="polite" className="sr-only">
        {totalPages}ページ中{currentPage}ページ目
      </div>

      <ul>
        <li data-paginate="arrow">
          <PaginationArrow currentPage={currentPage} direction="previous" href={previousHref} />
        </li>
        {getPaginationRange(currentPage, totalPages).map((page) =>
          typeof page === 'string' ? (
            <li data-paginate="ellipsis" key={page}>
              <EllipsisIndicator aria-hidden="true">
                <DotsThreeIcon />
              </EllipsisIndicator>
            </li>
          ) : (
            <li data-paginate="page" key={`page-${page}`}>
              <PageNumber href={getPageHref(page)} isCurrent={page === currentPage} page={page} />
            </li>
          ),
        )}
        <li data-paginate="progress">
          <PageCountDisplay>
            {currentPage} / {totalPages}
          </PageCountDisplay>
        </li>
        <li data-paginate="arrow">
          <PaginationArrow currentPage={currentPage} direction="next" href={nextHref} />
        </li>
      </ul>
    </PaginationNav>
  );
}

const PaginationNav = styled.nav`
  container-type: inline-size;

  ul {
    display: flex;
    gap: var(--spacing-100);
    align-items: center;
    /* 中央に寄せない。一覧を読み終えた視線は左端にあり、次のページへの操作を同じ左端に置くため。
       面の無い矢印は、押せる範囲のうちアイコンの外側の余白の分だけ左へ出し、アイコンの左端を一覧の左端にそろえる */
    margin-inline-start: calc((var(--sizes-icon-lg) - var(--sizes-icon-xs)) / -2);
    list-style: none;
  }

  li {
    display: flex;
  }

  [data-paginate='arrow'] {
    display: block;
  }

  [data-paginate='page'],
  [data-paginate='ellipsis'] {
    display: none;
  }

  @container (min-width: 600px) {
    [data-paginate='arrow'],
    [data-paginate='page'],
    [data-paginate='ellipsis'] {
      display: flex;
    }

    [data-paginate='progress'] {
      display: none;
    }
  }
`;

const paginationControlStyle = css`
  display: flex;
  flex-grow: 0;
  flex-shrink: 0;
  flex-basis: var(--sizes-icon-lg);
  align-items: center;
  justify-content: center;
  width: var(--sizes-icon-lg);
  height: var(--sizes-icon-lg);
  aspect-ratio: 1;
  padding: 0;
  font-family: inherit;
  font-size: var(--font-sizes-sm);
  font-variant-numeric: tabular-nums;
  color: var(--colors-gray-900);
  text-decoration: none;
  appearance: none;
  cursor: pointer;
  background-color: transparent;
  border: 0;
  border-radius: var(--radii-full);
  transition: background-color var(--transition-fast);

  &[aria-current='page'] {
    /* stylelint-disable-next-line declaration-property-value-disallowed-list -- gray-800 の面の上の文字で、比は 11.13:1 */
    color: var(--colors-gray-200);
    pointer-events: none;
    cursor: not-allowed;
    background-color: var(--colors-gray-800);
  }

  /* current と 1 つの規則にまとめない。まとめると、操作できない前へ・次へだけを current の面から戻す印が、要素に要るため */
  &:disabled {
    pointer-events: none;
    cursor: not-allowed;
  }

  &:not([aria-current='page']):not(:disabled) {
    &:hover {
      color: var(--colors-gray-900);
      background-color: var(--colors-gray-100);
    }
    &:active {
      color: var(--colors-gray-900);
      background-color: var(--colors-gray-200);
    }
  }
`;

const EllipsisIndicator = styled.span`
  display: grid;
  place-content: center;
  width: var(--sizes-icon-lg);
  height: var(--sizes-icon-lg);
  aspect-ratio: 1;
  line-height: 1;
  color: var(--colors-gray-900);
  pointer-events: none;
  user-select: none;
  background-color: transparent;
`;

const PageCountDisplay = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 var(--spacing-100);
  font-size: var(--font-sizes-sm);
  color: var(--colors-gray-900);
`;
