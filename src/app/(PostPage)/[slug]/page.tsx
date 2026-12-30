import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPostPageData } from '@/app/(PostPage)/[slug]/_lib/services/getPostPageData';
import { getMetadata } from '@/app/_metadata';
import { StructuredData } from '@/components/Functional/StructuredData';
import { pageSections } from '@/components/Page/_shared/pageSections';
import { PostSection } from '@/components/Page/_shared/PostSection';
import { TagSection } from '@/components/Page/_shared/TagSection';
import { PostActions } from '@/components/Page/Post/Actions';
import { PostContent } from '@/components/Page/Post/Content';
import { PostEdit } from '@/components/Page/Post/Edit';
import { PostHeader } from '@/components/Page/Post/Header';
import { PostLikes } from '@/components/Page/Post/Likes';
import { PostArticle } from '@/components/Page/Post/PostArticle';
import { PostShare } from '@/components/Page/Post/Share';
import { Alert } from '@/components/UI/Alert';
import { AUTHOR_NAME, AUTHOR_URL, BRIDGY_FED_URL } from '@/constants';
import { buildId } from '@/lib/config/environment';
import { getBlogPostingStructured, getBreadcrumbStructured, getDescriptionText } from '@/lib/domain/json-ld';
import { getDateAndUpdatedToSimpleFormat } from '@/lib/post/date';
import { getPostSlugs } from '@/lib/source/post';
import { tagPath } from '@/lib/tag/navigation';
import { getOgpImage, getPermalink } from '@/lib/utils/url';

type Params = Promise<{ slug: string }>;

/** generateMetadata と Page の両方で、記事が無ければ not-found にする */
async function loadPostPageData(params: Params) {
  const data = getPostPageData((await params).slug);

  if (!data) {
    notFound();
  }

  return data;
}

export async function generateStaticParams() {
  // 一覧(posts-list)でなく dist/posts から作る。公開日が未来の記事も、直リンクで開けるようにページを生成するため
  return getPostSlugs().map((slug) => ({
    slug: `${slug}.html`,
  }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug, title, content, noindex, meta, tagsWithCount } = (await loadPostPageData(params)).post;
  const { publishedTime, modifiedTime } = meta;
  const permalink = getPermalink(slug);
  const description = getDescriptionText(content);
  const ogpImage = `${getOgpImage(slug)}${buildId ? `?ts=${buildId}` : ''}`;

  return getMetadata({
    title,
    description,
    url: permalink,
    openGraph: {
      type: 'article',
      images: [{ url: ogpImage }],
      section: tagsWithCount[0]?.name,
      tags: tagsWithCount.map((tag) => tag.name),
      publishedTime,
      modifiedTime: modifiedTime || publishedTime,
    },
    other: {
      label1: 'Written by',
      data1: AUTHOR_NAME,
    },
    twitter: {
      card: 'summary_large_image',
      images: [{ url: ogpImage }],
    },
    robots: {
      'max-image-preview': 'large',
      ...(noindex === true && { index: false }),
    },
  });
}

export default async function Page({ params }: { params: Params }) {
  const { post, similarPost, similarTags, sameTagPosts, mostPopularTag, fallbackPosts, popularity } =
    await loadPostPageData(params);
  const permalink = getPermalink(post.slug);

  return (
    <>
      <StructuredData data={[getBlogPostingStructured(post, popularity), getBreadcrumbStructured(post)]} />
      <div className={pageSections}>
        <PostArticle className="h-entry">
          {/* Bridgy Fed が ActivityPub へ変換する際に読む microformats2 プロパティ */}
          <div hidden>
            <a className="u-url" href={permalink}>
              {permalink}
            </a>
            <a className="p-author h-card" href={AUTHOR_URL} rel="author">
              {AUTHOR_NAME}
            </a>
            {/* oxlint-disable-next-line jsx-a11y/anchor-has-content, react-doctor/anchor-has-content -- 親 div が hidden のため実際には誰にも到達不能。Bridgy Fed 公式ドキュメントの例が空リンクを要求 */}
            <a className="u-bridgy-fed" href={BRIDGY_FED_URL} />
          </div>
          {/* 共有の操作を題名の下に置かない。読む前に共有する人はおらず、本文の後（PostActions）の 1 か所で足りるため */}
          <PostHeader
            {...getDateAndUpdatedToSimpleFormat(post.date, post.updated)}
            tagsWithCount={post.tagsWithCount}
            title={post.title}
          >
            {!!post.note && <Alert hideLabel={true} html={post.note} type="note" />}
          </PostHeader>
          <PostContent content={post.content} />
          <PostActions>
            <PostShare title={post.title} url={permalink} />
            <PostEdit slug={post.slug} />
            <PostLikes url={permalink} />
          </PostActions>
        </PostArticle>
        <footer className={pageSections}>
          {/* 関連記事を関連タグより前に置く。本文を読み終えた読み手が、次の記事へ進むまでのスクロールを短くするため */}
          <PostSection as="aside" heading="関連記事" headingLevel="h2" posts={similarPost} />
          <TagSection as="aside" heading="関連タグ" headingLevel="h2" isWideCluster={false} tags={similarTags} />
          {mostPopularTag && (
            <PostSection
              as="aside"
              heading={`「${mostPopularTag.name}」タグの記事`}
              headingLevel="h2"
              // タグページの無いタグには「すべて見る」を出さない。リンク先が 404 になるため
              href={mostPopularTag.isNavigable ? tagPath(mostPopularTag.name) : undefined}
              posts={sameTagPosts}
              prefetch={false}
            />
          )}
          <PostSection
            as="aside"
            heading="最新記事"
            headingLevel="h2"
            href="/archive"
            posts={fallbackPosts}
            prefetch={false}
          />
        </footer>
      </div>
    </>
  );
}
