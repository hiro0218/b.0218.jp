import Link from 'next/link';
import { PostTag } from '@/components/Page/_shared/Tag';
import { timelineGrid, timelineMainColumn, timelineSideColumn } from '@/components/Page/_shared/timelineGrid';
import type { HeadingLevel } from '@/components/UI/Heading';
import { Cluster } from '@/components/UI/Layout/Cluster';
import { convertPostSlugToPath } from '@/lib/utils/url';
import type { ArticleSummary } from '@/types/source';
import { css, styled } from '@/ui/styled';

type Props = {
  posts: ArticleSummary[];
  prefetch?: boolean;
  /** 呼び出し元セクション見出しの次のレベルを渡す（既定 h3） */
  titleTagName?: HeadingLevel;
};

/**
 * タグをリンクにしない。行全体が題名のリンクになるため。
 * 日付は呼び出し側が表示用（YYYY/MM/DD。getDateAndUpdatedToSimpleFormat）に整えた値を、そのまま出す。
 * @summary 記事タイムラインリスト
 */
export const PostTimeline = ({ posts, prefetch, titleTagName = 'h3' }: Props) => {
  if (posts.length === 0) {
    return null;
  }

  const Title = titleTagName;

  return (
    <Root>
      <List>
        {posts.map((post) => {
          const link = convertPostSlugToPath(post.slug);
          const tags = post.tags ?? [];

          return (
            <Item className={timelineGrid} key={post.slug}>
              <Time className={timelineSideColumn} dateTime={post.date}>
                {post.date}
              </Time>
              <Body className={timelineMainColumn}>
                <Title className={titleStyle}>
                  {/* Link に true を渡さない。静的書き出しでは .txt を付けない URL を取りに行き、返ってきた記事の HTML を RSC として抱えて遷移が止まるため */}
                  <Link className={titleAnchorStyle} data-item-link href={link} prefetch={prefetch ? undefined : false}>
                    {post.title}
                  </Link>
                </Title>
                {tags.length > 0 && (
                  <Cluster gap={100}>
                    <PostTag size="chip" tags={tags.map((name) => ({ name }))} />
                  </Cluster>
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
  --timeline-item-padding-block: var(--spacing-400);
  /* 5vw だけを変えない。container-md・container-lg の 90vw が右の端に残す隙間（5vw）の内に、行の面を収めて横にスクロールさせないため */
  --timeline-item-padding-inline: min(var(--spacing-300), 5vw);
  position: relative;
  margin-top: calc(var(--timeline-item-padding-block) * -1);
  margin-bottom: calc(var(--timeline-item-padding-block) * -1);
  container-type: inline-size;
  isolation: isolate;
  transition: opacity var(--transition-slow);

  /* 他の行の不透明度を 0.6・0.8 にしない。文字は不透明度の分だけ地（#f8f8f8）に近づき、タグ（面 #e2e2e2 の上の gray-700）が 4.5:1 を割る。
     0.8 は 3.89:1 で、0.87 以上なら 4.5:1 を保てる */
  &:has(a[data-item-link]:hover) > li:not(:has(a[data-item-link]:hover)) {
    opacity: 0.9;
  }

  /* 未対応環境は li 自身の hover 背景を使い、対応環境だけ追随背景へ切り替える */
  @supports (anchor-scope: --post-timeline-item) and (position-anchor: --post-timeline-item) and (top: anchor(top)) and
    (width: anchor-size(width)) and selector(:has(*)) {
    anchor-scope: --post-timeline-item;

    /* hover していない間は opacity: 0 で置いておかず、display: none で消す。置いておくと、最初の hover で面が先頭の行から滑ってくるため */
    &::after {
      position: absolute;
      top: anchor(top, 0);
      left: anchor(left, 0);
      z-index: 0;
      display: none;
      width: anchor-size(width, 0);
      height: anchor-size(height, 0);
      position-anchor: --post-timeline-item;
      pointer-events: none;
      content: '';
      background-color: var(--colors-gray-a-75);
      border-radius: var(--radii-md);
    }

    &:has(a[data-item-link]:is(:hover, :focus-visible))::after {
      display: block;
      transition:
        top var(--transition-slow),
        left var(--transition-slow),
        width var(--transition-slow),
        height var(--transition-slow),
        background-color var(--transition-fast),
        opacity var(--transition-fast);
    }

    /* :focus-visible では現れるときに薄くしない。Chrome は焦点を移す途中で、どの行にも焦点が無いスタイルを一度計算するため、Tab のたびに面が消えて現れ直し、点滅する */
    &:has(a[data-item-link]:hover)::after {
      @starting-style {
        opacity: 0;
      }
    }

    &:has(a[data-item-link]:active)::after {
      background-color: var(--colors-gray-a-300);
    }

    @media (prefers-reduced-motion: reduce) {
      &::after {
        transition: none !important;
      }
    }
  }
`;

const Item = styled.li`
  /* content-visibility: auto で画面外の描画を省かない。題名とタグの折り返しで行の高さが変わり、仮の高さ（contain-intrinsic-size）では合わない。
     年別リンクの着地点と、記事から戻ったときの位置がずれるため */
  position: relative;
  row-gap: var(--spacing-75);
  padding: var(--timeline-item-padding-block) var(--timeline-item-padding-inline);
  margin-right: calc(var(--timeline-item-padding-inline) * -1);
  margin-left: calc(var(--timeline-item-padding-inline) * -1);
  border-radius: var(--radii-md);
  transition:
    background-color var(--transition-fast),
    opacity var(--transition-fast);

  @media (prefers-reduced-motion: reduce) {
    transition: background-color var(--transition-fast);
  }

  &:has(a[data-item-link]:hover) {
    background-color: var(--colors-gray-a-75);
  }

  &:has(a[data-item-link]:active) {
    background-color: var(--colors-gray-a-300);
  }

  &:has(a[data-item-link]:focus-visible) {
    outline: var(--border-widths-medium) solid var(--colors-focus-ring);
    outline-offset: var(--border-widths-medium);
  }

  @supports (anchor-scope: --post-timeline-item) and (position-anchor: --post-timeline-item) and (top: anchor(top)) and
    (width: anchor-size(width)) and selector(:has(*)) {
    z-index: var(--z-index-base);

    &:has(a[data-item-link]:is(:hover, :focus-visible)) {
      anchor-name: --post-timeline-item;
      background-color: transparent;
    }

    &:has(a[data-item-link]:active) {
      background-color: transparent;
    }

    /* hover 中は、hover した行以外を追随の基準にしない。キーボードの焦点が別の行に残っていると、hover を無視してその行へ追随するため */
    ol:has(a[data-item-link]:hover) > &:not(:has(a[data-item-link]:hover)) {
      anchor-name: none;
    }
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
  gap: var(--spacing-100);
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
