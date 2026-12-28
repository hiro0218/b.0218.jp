import type { MetadataRoute } from 'next';
import { createTagArchivePaginationStaticParams } from '@/app/(ArchivePage)/tags/[slug]/_lib/tagArchiveModel';
import { SITE_URL } from '@/constants';
import { getPostBySlug, getPostsListJson } from '@/lib/source/post';
import { tagPermalink } from '@/lib/tag/navigation';
import { getRoutableTags } from '@/lib/tag/routing';
import { getLastModifiedDate } from '@/lib/utils/date';
import { getOgpImage, getPermalink } from '@/lib/utils/url';
import type { PostSummary } from '@/types/source';

const posts = getPostsListJson();
// 全タグ（getTagsWithCount）を載せない。件数の少ないタグにはタグ別ページが無く、sitemap が 404 の URL を知らせるため
const tags = getRoutableTags();

export const dynamic = 'force-static';

const pages = [
  { path: '', priority: 1.0, usesLatestPostDate: true, changeFrequency: 'daily' as const },
  { path: 'popular', priority: 0.8, usesLatestPostDate: true, changeFrequency: 'daily' as const },
  { path: 'archive', priority: 0.8, usesLatestPostDate: true, changeFrequency: 'daily' as const },
  { path: 'tags', priority: 0.5, usesLatestPostDate: true, changeFrequency: 'weekly' as const },
  // @todo pages.json から生成する
  { path: 'about', priority: 0.5, usesLatestPostDate: false, changeFrequency: 'yearly' as const },
  { path: 'privacy', priority: 0.5, usesLatestPostDate: false, changeFrequency: 'yearly' as const },
] as const;

function getSitemapPosts(): (PostSummary & { lastModified: string })[] {
  return posts.flatMap((summary) => {
    const full = getPostBySlug(summary.slug);

    if (full?.noindex === true) return [];

    const date = full?.date ?? summary.date;

    // Google は lastmod を再クロール判断に使うので、公開日より後の更新日があれば優先する。
    return [{ ...summary, lastModified: getLastModifiedDate(date, full?.updated ?? summary.updated) }];
  });
}

export default function sitemap(): MetadataRoute.Sitemap {
  const sitemapPosts = getSitemapPosts();
  const latestPostDate = sitemapPosts
    .map((post) => post.lastModified)
    .toSorted()
    .at(-1);

  const pageList: MetadataRoute.Sitemap = pages.map(({ path, priority, usesLatestPostDate, changeFrequency }) => ({
    url: `${SITE_URL}/${path}`,
    lastModified: usesLatestPostDate ? latestPostDate : undefined,
    changeFrequency,
    priority,
  }));

  const postList: MetadataRoute.Sitemap = sitemapPosts.map((post) => ({
    url: getPermalink(post.slug),
    lastModified: post.lastModified,
    changeFrequency: 'monthly',
    priority: 0.7,
    images: [getOgpImage(post.slug)],
  }));

  // タグごとの最終更新を 1 パスで収集する。updated を見るため date 降順の初出では足りない。
  const latestTagPostDateMap = new Map<string, string>();

  for (const post of sitemapPosts) {
    for (const tag of post.tags) {
      const current = latestTagPostDateMap.get(tag);
      if (current === undefined || post.lastModified > current) {
        latestTagPostDateMap.set(tag, post.lastModified);
      }
    }
  }

  // 2 ページ目以降も独立 URL なので、1 ページ目と同じ lastmod で列挙する。
  const tagList: MetadataRoute.Sitemap = tags.flatMap(({ name, count }) =>
    [1, ...createTagArchivePaginationStaticParams(name, count).map(({ page }) => Number(page))].map((page) => ({
      url: tagPermalink(name, page),
      lastModified: latestTagPostDateMap.get(name),
      changeFrequency: 'weekly' as const,
      priority: 0.5,
    })),
  );

  return [...pageList, ...postList, ...tagList];
}
