import type { Metadata } from 'next/types';
import type { ListItem } from 'schema-dts';
import { getMetadata } from '@/app/_metadata';
import { StructuredData } from '@/components/Functional/StructuredData';
import { TagSection } from '@/components/Page/_shared/TagSection';
import { Title } from '@/components/UI/Title';
import { SITE_URL } from '@/constants';
import { getWebPageStructured } from '@/lib/domain/json-ld';
import { tagPermalink } from '@/lib/tag/navigation';
import { getRoutableTags } from '@/lib/tag/routing';

const tags = getRoutableTags().map((tag) => ({ ...tag, isNavigable: true }));
const title = 'タグ';
const description = `${tags.length}件のタグ`;
const url = `${SITE_URL}/tags`;

const listItem = tags.slice(0, 20).map(({ name }, i): ListItem => ({
  '@type': 'ListItem',
  position: i + 1,
  name,
  url: tagPermalink(name),
}));

export const metadata: Metadata = getMetadata({
  title,
  description,
  url,
});

export default function Page() {
  return (
    <>
      <StructuredData
        data={getWebPageStructured({
          name: title,
          description,
          listItem,
        })}
      />
      <Title paragraph={description}>{title}</Title>
      <TagSection layout="columns" tags={tags} />
    </>
  );
}
