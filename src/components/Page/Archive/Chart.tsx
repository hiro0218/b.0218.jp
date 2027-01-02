import Link from 'next/link';
import { css, styled } from '@/ui/styled';

/** ArchiveChart は並べ替えない。渡された順で出すので、新しい年を先に渡す */
export type YearPostCount = { year: string; postCount: number };

type Props = {
  totalPosts: number;
  years: YearPostCount[];
};

/** ページ内の他セクションから年別一覧へ戻るためのアンカー ID。href 側と id 側で共有する。 */
export const YEAR_INDEX_ANCHOR_ID = '年別一覧';

/** 年別セクションの見出しの id と、チャートのリンクの行き先を、別々に組み立てない。ずれるとリンクが切れるため、この関数に集める */
export function yearAnchorId(year: string) {
  return `${year}年`;
}

export const ArchiveChart = ({ years, totalPosts }: Props) => {
  if (years.length === 0) {
    return null;
  }

  // バー幅は最多の年を基準に正規化する。
  const maxPostCount = Math.max(...years.map(({ postCount }) => postCount));

  return (
    // tabIndex=-1: Next.js のハッシュ遷移は着地要素へ scrollIntoView 後に focus() を呼ぶが、
    // <nav> は tabindex なしでは focus 不能で no-op になる。それを可能にし、キーボード操作でも
    // 年見出し横の戻るリンク（↑）を押した後の次の Tab がこの一覧内から続くようにする。
    <Root aria-label={`年別アーカイブ（全${totalPosts}件）`} id={YEAR_INDEX_ANCHOR_ID} tabIndex={-1}>
      <List>
        {years.map(({ year, postCount }) => {
          const percent = `${((postCount / maxPostCount) * 100).toFixed(2)}%`;

          return (
            <li key={year} style={{ '--percent': percent } as React.CSSProperties}>
              {/* aria-label を付けない。見える文字（年と「N件」）を含まない名前は、音声操作で呼べないため */}
              {/* 先読みしない。行き先は表示中のページで、同じページのデータを取り直すため */}
              <Link className={AnchorStyle} href={`#${yearAnchorId(year)}`} prefetch={false}>
                <span data-part="year">
                  {year}
                  <span className="sr-only">年の記事一覧</span>
                </span>
                <span data-part="count">{postCount}件</span>
              </Link>
            </li>
          );
        })}
      </List>
    </Root>
  );
};

const Root = styled.nav`
  width: 100%;
  container-type: inline-size;
  /* 固定ヘッダーの高さ分だけジャンプ先をずらし、先頭行がヘッダーに隠れないようにする */
  scroll-margin-top: var(--sizes-header);
`;

const List = styled.ol`
  /* gap と列の式に、別々に値を書かない。gap だけを広げると、広い画面で 4 列が入らなくなるため */
  --gap: var(--spacing-100);

  display: grid;
  /* 列数を固定しない。狭い画面や大きい文字で、年が数字の途中で折れるため。
     最小幅（rem）は、年と 3 桁の件数が 1 行に収まる幅より狭くしない。px にもしない。文字を大きくしても列が減らないため。
     最小幅だけで列数を決めず、4 等分した幅を下限に加える。広い画面で列が増え続け、棒の長さの差が読み取りにくくなるため */
  grid-template-columns: repeat(auto-fill, minmax(max(5.625rem, (100% - 3 * var(--gap)) / 4), 1fr));
  gap: var(--gap);
  list-style: none;
`;

const AnchorStyle = css`
  --fill: var(--colors-gray-a-100);

  position: relative;
  /* column-gap を足さない。列が増える境目の幅で、件数だけが折り返すため */
  display: flex;
  /* center にしない。件数が折り返したマスだけ、年の位置が同じ行のマスとずれるため */
  align-items: baseline;
  justify-content: space-between;
  height: 100%;
  min-height: var(--sizes-touch-target);
  padding: var(--spacing-100) clamp(var(--spacing-100), 2cqw, var(--spacing-300));
  overflow: hidden;
  font-size: var(--font-sizes-sm);
  font-variant-numeric: tabular-nums;
  line-height: var(--grid-line-height-sm);
  color: var(--colors-gray-700);
  border-radius: var(--radii-sm);
  isolation: isolate;
  transition: color var(--transition-normal);

  /* 面（::before）と棒（::after）をリンク自身に描かない。押下で縮めると、文字と押せる範囲まで縮むため */
  &::before,
  &::after {
    position: absolute;
    inset: 0;
    z-index: -1;
    content: '';
    border-radius: inherit;
    transition: background-color var(--transition-normal);
  }

  &::before {
    background-color: var(--colors-gray-a-50);
  }

  /* 棒の長さを width で決めない。縮む中心が面とずれ、押したときに棒だけ左へ寄るため */
  &::after {
    background-color: var(--fill);
    clip-path: inset(0 calc(100% - var(--percent)) 0 0);
  }

  @media (prefers-reduced-motion: no-preference) {
    &::before,
    &::after {
      transition:
        background-color var(--transition-normal),
        transform var(--transition-normal);
    }

    &:active::before,
    &:active::after {
      transform: scale(0.98);
    }
  }

  & > [data-part='year'] {
    color: var(--colors-gray-900);
  }

  /* 件数は white-space: nowrap にしない。文字の間隔を広げて幅に収まらなくなっても、「26」「件」の 2 行に折り返してマスの中に収まる。
     nowrap のまま overflow: hidden を外さない。件数が隣のマスに重なるため */
  & > [data-part='count'] {
    line-height: var(--grid-line-height-body);
    color: var(--colors-gray-900);
  }

  &:hover {
    --fill: var(--colors-gray-a-200);

    color: var(--colors-gray-900);
  }

  &:hover::before {
    background-color: var(--colors-gray-a-75);
  }

  &:active {
    --fill: var(--colors-gray-300);

    color: var(--colors-gray-900);
  }

  &:active::before {
    background-color: var(--colors-gray-a-100);
  }

  &:focus-visible {
    --fill: var(--colors-gray-300);

    color: var(--colors-gray-900);
    transition: none;
  }

  &:focus-visible::before {
    background-color: var(--colors-gray-a-100);
  }

  &:focus-visible::before,
  &:focus-visible::after {
    transition: none;
  }
`;
