import type { JSX, ReactNode } from 'react';
import { ArticleCard } from '@/components/Page/_shared/ArticleCard';
import { PostTimeline } from '@/components/Page/_shared/PostTimeline';
import { Heading, type HeadingLevel } from '@/components/UI/Heading';
import { Grid } from '@/components/UI/Layout/Grid';
import { Stack } from '@/components/UI/Layout/Stack';
import { LinkMore } from '@/components/UI/LinkMore';
import { getPrimaryCategory } from '@/lib/tag/category';
import { getTagCategoriesJson } from '@/lib/tag/derived';
import { convertPostSlugToPath } from '@/lib/utils/url';
import type { ArticleSummary } from '@/types/source';
import { css } from '@/ui/styled';
import type { SpaceGap } from '@/ui/styled/theme/tokens/spacing';

const CHILD_HEADING_LEVEL = { h2: 'h3', h3: 'h4', h4: 'h5', h5: 'h6' } as const satisfies Partial<
  Record<HeadingLevel, HeadingLevel>
>;

type ListProps = {
  posts: ArticleSummary[];
  prefetch?: boolean;
  titleTagName: HeadingLevel;
};

function PostCardGrid({ posts, prefetch, titleTagName }: ListProps) {
  const categoryMap = getTagCategoriesJson();

  return (
    <Grid className={cardGridStyle} minItemWidth="13rem">
      {posts.map(({ date, slug, tags, title, updated }) => (
        <ArticleCard
          category={getPrimaryCategory(tags, categoryMap)}
          date={date}
          key={slug}
          link={convertPostSlugToPath(slug)}
          prefetch={prefetch}
          tags={tags}
          title={title}
          titleTagName={titleTagName}
          updated={updated}
        />
      ))}
    </Grid>
  );
}

// timeline の見出しと一覧の間隔を row（32）にしない。行の上下の余白で、行どうしの間は 48 になる。32 では見出しの文字から 1 行目の文字までが、行どうしの間より近い。見出しが一覧全体でなく 1 行目に付いて見えるため。
const LAYOUTS = {
  card: { gap: 500, List: PostCardGrid },
  timeline: { gap: 700, List: PostTimeline },
} as const satisfies Record<string, { gap: SpaceGap; List: (props: ListProps) => ReactNode }>;

type Props = Omit<ListProps, 'titleTagName'> & {
  heading?: string;
  headingLevel?: keyof typeof CHILD_HEADING_LEVEL;
  href?: string;
  as?: keyof JSX.IntrinsicElements;
  layout?: keyof typeof LAYOUTS;
};

export const PostSection = ({
  as = 'section',
  heading,
  headingLevel = 'h2',
  href,
  posts,
  prefetch,
  layout = 'card',
}: Props) => {
  if (posts.length === 0) {
    return null;
  }

  // 見出しの有無を問わず、題名は見出しの次の段に固定しない。見出しの無い一覧（/popular・タグのページ）が、h1 → h3 と段を飛ばすため
  const titleTagName = heading ? CHILD_HEADING_LEVEL[headingLevel] : headingLevel;
  const { gap, List } = LAYOUTS[layout];

  // 見出しの太字（isBold）を外さない。timeline の題名が 400 なので、太さで見出しと区別できなくなるため
  return (
    <Stack as={as} gap={gap}>
      {!!heading && (
        <Heading as={headingLevel} isBold textSide={href && <LinkMore href={href} text="すべて見る" />}>
          {heading}
        </Heading>
      )}
      <List posts={posts} prefetch={prefetch} titleTagName={titleTagName} />
    </Stack>
  );
};

// カード 1 枚の最小幅（minItemWidth）を 14〜16rem（224〜256px）にしない。3 枚は 720〜816px 要り、記事の列が 691 の 768px と 689.6 の 1024px で 2 枚に減るため。
// gap を container query で切り替えない。container query は祖先の幅を見る。Grid 自身の幅で gap を切り替えられないため
const cardGridStyle = css`
  gap: var(--spacing-300);

  @media (min-width: 48rem) {
    gap: var(--spacing-400);
  }
`;
