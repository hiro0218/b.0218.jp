import { SITE_URL } from '@/constants';
import type { ArticleSummary } from '@/types/source';

const TAG_ARCHIVE_ITEMS_PER_PAGE = 10;

export type StaticTagPageParam = {
  slug: string;
  page: string;
};

function calculateTotalPages(totalItems: number): number {
  return Math.max(1, Math.ceil(totalItems / TAG_ARCHIVE_ITEMS_PER_PAGE));
}

/** 2ページ目以降のときだけ、見出しや説明の後ろに付ける「（N ページ目）」を返す */
export function getTagArchivePageSuffix(currentPage: number): string {
  return currentPage > 1 ? `（${currentPage}ページ目）` : '';
}

export function getTagArchivePageHref(basePath: string, page: number): string {
  const normalizedBasePath = basePath.endsWith('/') && basePath !== '/' ? basePath.slice(0, -1) : basePath;

  return page <= 1 ? normalizedBasePath : `${normalizedBasePath}/${page}`;
}

export function parseTagPageSegment(page: string): number | null {
  const pageNumber = Number(page);

  // 1ページ目は /tags/<TagUrlPath> に正規化し、重複 URL を作らない。
  return Number.isInteger(pageNumber) && pageNumber >= 2 ? pageNumber : null;
}

export function createTagArchiveMetadataModel({
  routeSlug,
  tag,
  currentPage = 1,
}: {
  routeSlug: string;
  tag: string;
  currentPage?: number;
}) {
  const suffix = getTagArchivePageSuffix(currentPage);

  return {
    // 主題はタグ名。英語の "Tag:" / "Page N" は本文言語とずれ、title link の差し替え対象になる。
    title: `${tag}${suffix}`,
    description: `${tag}の記事一覧${suffix}`,
    canonicalUrl: `${SITE_URL}${getTagArchivePageHref(`/tags/${routeSlug}`, currentPage)}`,
  };
}

export function createTagArchivePaginationStaticParams(routeSlug: string, totalItems: number): StaticTagPageParam[] {
  // 1ページ目は親 route の責務なので、子 route では 2ページ目以降だけを静的生成する。
  return Array.from({ length: calculateTotalPages(totalItems) - 1 }, (_, index) => ({
    slug: routeSlug,
    page: String(index + 2),
  }));
}

export function createTagArchivePageModel({
  routeSlug,
  tag,
  posts,
  currentPage,
}: {
  routeSlug: string;
  tag: string;
  posts: ArticleSummary[];
  currentPage: number;
}) {
  const totalPages = calculateTotalPages(posts.length);

  if (currentPage < 1 || currentPage > totalPages) {
    return null;
  }

  const startIndex = (currentPage - 1) * TAG_ARCHIVE_ITEMS_PER_PAGE;

  return {
    posts: posts.slice(startIndex, startIndex + TAG_ARCHIVE_ITEMS_PER_PAGE),
    metadata: createTagArchiveMetadataModel({ routeSlug, tag, currentPage }),
    totalPages,
  };
}
