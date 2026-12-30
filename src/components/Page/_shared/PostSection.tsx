import type { JSX } from 'react';
import { PostList } from '@/components/Page/_shared/PostList';
import { Heading, type HeadingLevel } from '@/components/UI/Heading';
import { Stack } from '@/components/UI/Layout/Stack';
import { LinkMore } from '@/components/UI/LinkMore';
import type { ArticleSummary } from '@/types/source';

const CHILD_HEADING_LEVEL = { h2: 'h3', h3: 'h4', h4: 'h5', h5: 'h6' } as const satisfies Partial<
  Record<HeadingLevel, HeadingLevel>
>;

/** 最新記事の一覧の後ろに置く、記事一覧（/archive）へのリンク */
export const ARCHIVE_LINK = { href: '/archive', label: '記事をすべて見る' };

type Props = {
  posts: ArticleSummary[];
  prefetch?: boolean;
  heading?: string;
  headingLevel?: keyof typeof CHILD_HEADING_LEVEL;
  /** 一覧の後ろに置くリンク。label には行き先の中身を入れる（「記事をすべて見る」）。見出しから離れた位置では「すべて見る」だけだと何の一覧か分からないため */
  link?: { href: string; label: string };
  as?: keyof JSX.IntrinsicElements;
};

/**
 * 記事の並びは、どのページでも一覧の行（PostList）で見せる。カードなど別の形を足さない。同じ「記事」が、ページによって別の部品に見えるため。
 * @summary 見出しつきの記事の一覧
 */
export const PostSection = ({ as = 'section', heading, headingLevel = 'h2', link, posts, prefetch }: Props) => {
  if (posts.length === 0) {
    return null;
  }

  // 見出しの有無を問わず、題名は見出しの次の段に固定しない。見出しの無い一覧（/popular・タグのページ）が、h1 → h3 と段を飛ばすため
  const titleTagName = heading ? CHILD_HEADING_LEVEL[headingLevel] : headingLevel;

  // 見出しと一覧の間隔を 32 にしない。行の上下の余白で、行どうしの間は 48 になる。32 では見出しの文字から 1 行目の文字までが、行どうしの間より近い。見出しが一覧全体でなく 1 行目に付いて見えるため。
  // 見出しの太字（isBold）を外さない。一覧の題名が 400 なので、太さで見出しと区別できなくなるため
  // 「すべて見る」を見出しの右端に置かない。狭い画面では一覧が 1 画面より長く、読み終えた位置からリンクが見えなくなるため
  return (
    <Stack as={as} gap={700}>
      {!!heading && (
        <Heading as={headingLevel} isBold>
          {heading}
        </Heading>
      )}
      <PostList posts={posts} prefetch={prefetch} titleTagName={titleTagName} />
      {!!link && <LinkMore href={link.href} text={link.label} />}
    </Stack>
  );
};
