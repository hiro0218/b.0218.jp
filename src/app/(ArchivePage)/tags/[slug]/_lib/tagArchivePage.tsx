import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  createTagArchiveMetadataModel,
  createTagArchivePageModel,
  createTagArchivePaginationStaticParams,
  getTagArchivePageSuffix,
  type StaticTagPageParam,
} from '@/app/(ArchivePage)/tags/[slug]/_lib/tagArchiveModel';
import { getMetadata } from '@/app/_metadata';
import { StructuredData } from '@/components/Functional/StructuredData';
import { pageSections } from '@/components/Page/_shared/pageSections';
import { PostSection } from '@/components/Page/_shared/PostSection';
import { TagSection } from '@/components/Page/_shared/TagSection';
import { ArchivePagination } from '@/components/Page/Archive/Pagination';
import { Stack } from '@/components/UI/Layout/Stack';
import { Title } from '@/components/UI/Title';
import { SITE_FEED_PATH, SITE_NAME } from '@/constants';
import { getCollectionPageStructured } from '@/lib/domain/json-ld';
import { getTagPosts } from '@/lib/post/tagPosts';
import { tagFeedPermalink, tagPath } from '@/lib/tag/navigation';
import { getRoutableTags } from '@/lib/tag/routing';
import { getSimilarTags } from '@/lib/tag/similar';
import { tagFromUrlPath } from '@/lib/tag/url';

type TagArchivePageProps = {
  slug: string;
  currentPage?: number;
};

export function getTagPaginationStaticParams(): StaticTagPageParam[] {
  return getRoutableTags().flatMap((tag) => createTagArchivePaginationStaticParams(tag.name, tag.count));
}

export function getTagArchiveMetadata({ slug, currentPage = 1 }: TagArchivePageProps): Metadata {
  const name = tagFromUrlPath(slug);
  const metadata = createTagArchiveMetadataModel({ tag: name, currentPage });

  return getMetadata({
    title: metadata.title,
    description: metadata.description,
    url: metadata.canonicalUrl,
    alternates: {
      types: {
        'application/rss+xml': [
          { title: SITE_NAME, url: SITE_FEED_PATH },
          { title: name, url: tagFeedPermalink(name) },
        ],
      },
    },
  });
}

export function TagArchivePage({ slug, currentPage = 1 }: TagArchivePageProps) {
  const name = tagFromUrlPath(slug);
  const posts = getTagPosts(name) ?? notFound();
  const model = createTagArchivePageModel({ tag: name, posts, currentPage }) ?? notFound();

  return (
    <>
      <StructuredData
        data={getCollectionPageStructured({ name: model.metadata.title, description: model.metadata.description })}
      />
      <Title paragraph={`${posts.length}件の記事${getTagArchivePageSuffix(currentPage)}`}>{name}</Title>
      <div className={pageSections}>
        <Stack gap={800}>
          <PostSection posts={model.posts} />
          <ArchivePagination
            currentPage={currentPage}
            getPageHref={(page) => tagPath(name, page)}
            totalPages={model.totalPages}
          />
        </Stack>
        <TagSection as="aside" heading="関連タグ" isWideCluster={false} tags={getSimilarTags(name)} />
      </div>
    </>
  );
}
