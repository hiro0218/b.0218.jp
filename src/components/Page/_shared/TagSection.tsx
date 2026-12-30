import type { JSX } from 'react';
import type { PostTagItem } from '@/components/Page/_shared/Tag';
import { PostTag } from '@/components/Page/_shared/Tag';
import { Heading, type HeadingLevel } from '@/components/UI/Heading';
import { Cluster } from '@/components/UI/Layout/Cluster';
import { Stack } from '@/components/UI/Layout/Stack';
import { LinkMore } from '@/components/UI/LinkMore';

type Props = {
  heading?: string;
  headingLevel?: Exclude<HeadingLevel, 'h1'>;
  isWideCluster?: boolean;
  tags: PostTagItem[];
  /** 使い方は PostSection の link と同じ */
  link?: { href: string; label: string };
  as?: keyof JSX.IntrinsicElements;
};

export const TagSection = ({
  as = 'section',
  heading,
  headingLevel = 'h2',
  tags,
  link,
  isWideCluster = true,
}: Props) => {
  if (tags.length === 0) {
    return null;
  }

  // 「すべて見る」を見出しの右端に置かない。記事の一覧（PostSection）と同じ位置にし、セクションごとに探させないため
  return (
    <Stack as={as} gap={500}>
      {!!heading && (
        <Heading as={headingLevel} isBold>
          {heading}
        </Heading>
      )}
      <Cluster isWide={isWideCluster}>
        <PostTag size="pill" tags={tags} />
      </Cluster>
      {!!link && <LinkMore href={link.href} text={link.label} />}
    </Stack>
  );
};
