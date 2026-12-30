import type { Metadata } from 'next';
import { feedAlternateTypes } from '@/app/_metadata';
import { StructuredData } from '@/components/Functional/StructuredData';
import { pageSections } from '@/components/Page/_shared/pageSections';
import { ARCHIVE_LINK, PostSection } from '@/components/Page/_shared/PostSection';
import { TagSection } from '@/components/Page/_shared/TagSection';
import { HomeHero } from '@/components/Page/Home/Hero';
import { SectionInner } from '@/components/UI/Layout/SectionInner';
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/constants';
import { getOrganizationStructured, getWebSiteStructured } from '@/lib/domain/json-ld';
import { getFilteredPosts, getPopularPost, getRecentPosts, isIgnoredPostTag } from '@/lib/post/list';
import { getTagsWithCount } from '@/lib/source/tag';
import { isRoutableTagCount } from '@/lib/tag/routing';

const POPULAR_POST_DISPLAY_LIMIT = 6;

const tagsWithCount = getTagsWithCount();
const recentPosts = getRecentPosts();
const filteredPosts = getFilteredPosts();
const popularPosts = getPopularPost(filteredPosts, POPULAR_POST_DISPLAY_LIMIT);
const tags = tagsWithCount
  .filter(({ name, count }) => !isIgnoredPostTag(name) && count >= 10)
  .slice(0, 25)
  .map((tag) => ({ ...tag, isNavigable: isRoutableTagCount(tag.count) }));

export const metadata: Metadata = {
  title: {
    absolute: `${SITE_NAME} - ${SITE_DESCRIPTION}`,
  },
  alternates: {
    canonical: SITE_URL,
    types: feedAlternateTypes,
  },
};

export default function Page() {
  const webSiteStructured = getWebSiteStructured();
  const organizationStructured = getOrganizationStructured();

  return (
    <>
      <StructuredData data={[webSiteStructured, organizationStructured]} />

      <h1 className="sr-only">{`${SITE_NAME} - ${SITE_DESCRIPTION}`}</h1>

      <SectionInner size="default">
        <div className={pageSections}>
          <section>
            <HomeHero />
          </section>
          {/* 「記事」でまとめる見出しは置かない。最新記事と定番記事の間にある「タグ」は記事でなく、名前が合わないため */}
          <PostSection heading="最新記事" link={ARCHIVE_LINK} posts={recentPosts} prefetch />
          <TagSection
            heading="タグ"
            isWideCluster={false}
            link={{ href: '/tags', label: 'タグをすべて見る' }}
            tags={tags}
          />
          <PostSection
            heading="定番記事"
            link={{ href: '/popular', label: '定番記事をすべて見る' }}
            posts={popularPosts}
            prefetch
          />
        </div>
      </SectionInner>
    </>
  );
}
