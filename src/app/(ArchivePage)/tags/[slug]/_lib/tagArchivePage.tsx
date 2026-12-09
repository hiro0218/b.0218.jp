import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  createTagArchiveMetadataModel,
  createTagArchivePageModel,
  createTagArchivePaginationStaticParams,
  getTagArchivePageHref,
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
import { getSimilarTag } from '@/lib/tag/derived';
import { tagFeedPermalink, tagPath } from '@/lib/tag/navigation';
import { getRoutableTags } from '@/lib/tag/routing';
import { tagFromUrlPath } from '@/lib/tag/url';

type TagArchivePageProps = {
  slug: string;
  currentPage?: number;
};

const LIMIT_SIMILAR_TAGS = 10;

// タグページとして存在する（閲覧可能な）タグとその記事数。getRoutableTags() は
// TAG_VIEW_LIMIT 以上のタグのみを既に絞り込んでキャッシュ済みなので、ここでは
// 生のタグ→記事索引を読み直さず参照するだけにする。
const routableTagCounts = new Map(getRoutableTags().map((tag) => [tag.name, tag.count]));
const similarTagsIndex = getSimilarTag();

function getSimilarTags(tag: string): { name: string; count: number; isNavigable: boolean }[] {
  return Object.keys(similarTagsIndex[tag] ?? {})
    .flatMap((name) => {
      const count = routableTagCounts.get(name);
      return count === undefined ? [] : [{ name, count, isNavigable: true }];
    })
    .toSorted((a, b) => b.count - a.count)
    .slice(0, LIMIT_SIMILAR_TAGS);
}

export function getTagPaginationStaticParams(): StaticTagPageParam[] {
  return getRoutableTags().flatMap((tag) => createTagArchivePaginationStaticParams(tag.name, tag.count));
}

export function getTagArchiveMetadata({ slug, currentPage = 1 }: TagArchivePageProps): Metadata {
  const name = tagFromUrlPath(slug);
  const metadata = createTagArchiveMetadataModel({ routeSlug: slug, tag: name, currentPage });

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
  const model = createTagArchivePageModel({ routeSlug: slug, tag: name, posts, currentPage }) ?? notFound();
  const basePath = tagPath(name);

  return (
    <>
      <StructuredData
        data={getCollectionPageStructured({ name: model.metadata.title, description: model.metadata.description })}
      />
      <Title paragraph={`${posts.length}件の記事${getTagArchivePageSuffix(currentPage)}`}>{name}</Title>
      <div className={pageSections}>
        <Stack gap={800}>
          <PostSection layout="timeline" posts={model.posts} />
          <ArchivePagination
            currentPage={currentPage}
            getPageHref={(page) => getTagArchivePageHref(basePath, page)}
            totalPages={model.totalPages}
          />
        </Stack>
        <TagSection as="aside" heading="関連タグ" headingLevel="h2" isWideCluster={false} tags={getSimilarTags(name)} />
      </div>
    </>
  );
}
