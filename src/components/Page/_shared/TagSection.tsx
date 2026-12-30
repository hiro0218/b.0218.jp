import type { JSX } from 'react';
import type { PostTagItem } from '@/components/Page/_shared/Tag';
import { PostTag } from '@/components/Page/_shared/Tag';
import { Heading } from '@/components/UI/Heading';
import { Cluster } from '@/components/UI/Layout/Cluster';
import { Stack } from '@/components/UI/Layout/Stack';
import { LinkMore } from '@/components/UI/LinkMore';

type Props = {
  heading?: string;
  isWideCluster?: boolean;
  tags: PostTagItem[];
  href?: string;
  as?: keyof JSX.IntrinsicElements;
};

export const TagSection = ({ as = 'section', heading, tags, href, isWideCluster = true }: Props) => {
  if (tags.length === 0) {
    return null;
  }

  return (
    <Stack as={as} gap={500}>
      {!!heading && (
        <Heading as="h2" isBold textSide={href && <LinkMore href={href} text="すべて見る" />}>
          {heading}
        </Heading>
      )}
      <Cluster isWide={isWideCluster}>
        <PostTag size="pill" tags={tags} />
      </Cluster>
    </Stack>
  );
};
