import Link from 'next/link';
import { mainColumn, sideColumn, sideMainGrid } from '@/components/Page/_shared/sideMainGrid';
import type { HeadingLevel } from '@/components/UI/Heading';
import { toDateTimeAttribute } from '@/lib/utils/date';
import { convertPostSlugToPath } from '@/lib/utils/url';
import type { ArticleSummary } from '@/types/source';
import { css, cx, styled } from '@/ui/styled';
import { followingSurface } from '@/ui/styled/components/followingSurface';
import { stateLayer } from '@/ui/styled/components/stateLayerControl';

type Props = {
  posts: ArticleSummary[];
  prefetch?: boolean;
  /** 呼び出し元セクション見出しの次のレベルを渡す（既定 h3） */
  titleTagName?: HeadingLevel;
};

/**
 * タグをリンクにせず、面も付けない。行全体が題名のリンクになり、面のあるタグは押せるタグ（PostTag）と同じ形で、押せるように見えるため。
 * 日付は呼び出し側が表示用（YYYY/MM/DD。getDateAndUpdatedToSimpleFormat）に整えた値を、そのまま出す。
 * @summary 記事の一覧
 */
export const PostList = ({ posts, prefetch, titleTagName = 'h3' }: Props) => {
  if (posts.length === 0) {
    return null;
  }

  const Title = titleTagName;

  return (
    <Root>
      <List className={followingSurface}>
        {posts.map((post) => {
          const link = convertPostSlugToPath(post.slug);
          const tags = post.tags ?? [];

          return (
            <Item className={cx(sideMainGrid, stateLayer)} key={post.slug}>
              <Time className={sideColumn} dateTime={toDateTimeAttribute(post.date)}>
                {post.date}
              </Time>
              <Body className={mainColumn}>
                <Title className={titleStyle}>
                  {/* Link に true を渡さない。静的書き出しでは .txt を付けない URL を取りに行き、返ってきた記事の HTML を RSC として抱えて遷移が止まるため */}
                  <Link className={titleAnchorStyle} data-item-link href={link} prefetch={prefetch ? undefined : false}>
                    {post.title}
                  </Link>
                </Title>
                {tags.length > 0 && (
                  <Tags>
                    {tags.map((name) => (
                      <span key={name}>{name}</span>
                    ))}
                  </Tags>
                )}
              </Body>
            </Item>
          );
        })}
      </List>
    </Root>
  );
};

// 負の margin は、Root でなく内側の List にだけ置く。Root 自身は margin を持たないため（Zero Margin Principle）
const Root = styled.div`
  display: flow-root;
`;

const List = styled.ol`
  --item-padding-block: var(--spacing-400);
  /* 5vw だけを変えない。container-md・container-lg の 90vw が右の端に残す隙間（5vw）の内に、行の面を収めて横にスクロールさせないため */
  --item-padding-inline: min(var(--spacing-300), 5vw);
  position: relative;
  margin-top: calc(var(--item-padding-block) * -1);
  margin-bottom: calc(var(--item-padding-block) * -1);
  container-type: inline-size;
  transition: opacity var(--transition-slow);

  /* 他の行の不透明度を 0.8 未満にしない。地（#f8f8f8）に近づいた日付とタグ（gray-700）が 4.5:1 を割るため */
  &:has(a[data-item-link]:hover) > li:not(:has(a[data-item-link]:hover)) {
    opacity: 0.9;
  }
`;

const Item = styled.li`
  /* content-visibility: auto で画面外の描画を省かない。題名とタグの折り返しで行の高さが変わり、仮の高さ（contain-intrinsic-size）では合わない。
     年別リンクの着地点と、記事から戻ったときの位置がずれるため */
  position: relative;
  row-gap: var(--spacing-75);
  padding: var(--item-padding-block) var(--item-padding-inline);
  margin-right: calc(var(--item-padding-inline) * -1);
  margin-left: calc(var(--item-padding-inline) * -1);
  border-radius: var(--radii-md);
  transition: opacity var(--transition-fast);

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

  &:has(a[data-item-link]:focus-visible) {
    outline: var(--border-widths-medium) solid var(--colors-focus-ring);
    outline-offset: var(--border-widths-medium);
  }

  @container (min-width: 40rem) {
    align-items: baseline;
  }
`;

const Time = styled.time`
  font-family: var(--fonts-family-monospace);
  font-size: var(--font-sizes-sm);
  line-height: var(--grid-line-height-body);
  color: var(--colors-gray-700);
  white-space: nowrap;

  @container (min-width: 40rem) {
    line-height: 1;
  }
`;

const Body = styled.div`
  display: flex;
  flex-direction: column;
  /* 題名とタグの間を 8px 以下に詰めない。折り返した題名の行間と同じに見え、タグが題名の続きの行に読めるため */
  gap: var(--spacing-300);
`;

// タグどうしの間を spacing-100 まで詰めない。「Advent Calendar」のように語の間が空くタグで、タグの境目が語の間と見分けにくいため
const Tags = styled.div`
  display: flex;
  flex-wrap: wrap;
  column-gap: var(--spacing-300);
  font-size: var(--font-sizes-sm);
  line-height: var(--grid-line-height-sm);
  color: var(--colors-gray-700);
`;

const titleStyle = css`
  font-size: var(--font-sizes-lg);
  /* 題名の太さを 700 にしない。一覧のページで文字の大半が太字になると、見出しは目立たないため */
  font-weight: var(--font-weights-normal);
  /* 行の高さを見出しと同じ sm（28px）にしない。2 行に折り返すと、本文より行が詰まって見えるため */
  line-height: var(--grid-line-height-md);
  color: var(--colors-gray-900);

  a {
    color: inherit;
    transition: color var(--transition-fast);
  }
`;

const titleAnchorStyle = css`
  &::before {
    position: absolute;
    inset: 0;
    cursor: pointer;
    content: '';
  }

  /* 焦点の枠で題名の文字だけを囲まず、行（Item）に出す。行全体が題名のリンクの押せる範囲になるため */
  &:focus-visible {
    box-shadow: none;
  }
`;
