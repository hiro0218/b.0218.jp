import type {
  AboutPage,
  Article,
  BlogPosting,
  BreadcrumbList,
  CollectionPage,
  Event,
  ItemList,
  ListItem,
  Organization,
  PresentationDigitalDocument,
  ProfilePage,
  WebPage,
  WebSite,
  WithContext,
} from 'schema-dts';

import { AUTHOR_ICON, AUTHOR_NAME, AUTHOR_URL, SITE_DESCRIPTION, SITE_NAME, SITE_URL, URL } from '@/constants';
import { getTagsWithCount } from '@/lib/source/tag';
import { getPrimaryCategory } from '@/lib/tag/category';
import { getTagCategoriesJson } from '@/lib/tag/derived';
import { tagPermalink } from '@/lib/tag/navigation';
import { convertToISO8601WithTimezone } from '@/lib/utils/date';
import { getPermalink } from '@/lib/utils/url';
import type {
  Activities,
  ActivityCompany,
  ActivityWork,
  PopularityDetail,
  Post,
  TagCategoryName,
} from '@/types/source';

const EMOJI_REGEX = /[\p{Extended_Pictographic}\p{Emoji_Component}\p{Regional_Indicator}]/gu;

const KNOWS_ABOUT_LIMIT = 10;
const SCHEMA_IMAGE_BY_CATEGORY: Record<TagCategoryName, string> = {
  development: `${SITE_URL}/thumbnail/develop.png`,
  technology: `${SITE_URL}/thumbnail/tech.png`,
  other: `${SITE_URL}/thumbnail/note.png`,
};
const SCHEMA_IMAGE_FALLBACK = `${SITE_URL}/thumbnail/etc.png`;
const SCHEMA_IMAGE_MOVIE = `${SITE_URL}/thumbnail/movie.png`;
const MOVIE_TAGS = new Set(['名探偵コナン']);

/** 記事タグから著者の knowsAbout を算出（development カテゴリの上位タグ） */
const getKnowsAbout = (): string[] => {
  const tagsWithCount = getTagsWithCount();
  const tagCategories = getTagCategoriesJson();

  return tagsWithCount
    .filter((tag) => tagCategories[tag.name] === 'development')
    .slice(0, KNOWS_ABOUT_LIMIT)
    .map((tag) => tag.name);
};

/** 記事側 JSON-LD の author から参照される Person の識別子 */
const AUTHOR_ID = AUTHOR_URL;

/** 記事・活動実績など、簡略化した Person 参照を必要とする箇所で共有する */
const AUTHOR_REF = {
  '@type': 'Person' as const,
  '@id': AUTHOR_ID,
  name: AUTHOR_NAME,
  url: `${SITE_URL}/about`,
} as const;

const AUTHOR = {
  '@type': 'Person',
  '@id': AUTHOR_ID,
  name: AUTHOR_NAME,
  image: AUTHOR_ICON,
  url: `${SITE_URL}/about`,
  sameAs: [...Object.values(URL)],
  jobTitle: 'Frontend Developer',
  knowsAbout: getKnowsAbout(),
  description: 'バックエンド開発を経て、CSS設計・Web標準・アクセシビリティを探求するフロントエンドエンジニア',
} as const;

export const getBlogPostingImage = (post: Pick<Post, 'tags'>): string => {
  if (post.tags.some((tag) => MOVIE_TAGS.has(tag))) return SCHEMA_IMAGE_MOVIE;

  const category = getPrimaryCategory(post.tags, getTagCategoriesJson());

  return category ? SCHEMA_IMAGE_BY_CATEGORY[category] : SCHEMA_IMAGE_FALLBACK;
};

export const getDescriptionText = (postContent: string): string => {
  return (
    postContent
      .replace(/(?:\r\n|\r|\n)/g, ' ') // 改行をスペースに置換
      .replace(/<\/?[^>]+(>|$)/g, '') // HTMLタグを削除
      // 絵文字と記号を削除（サロゲートペア対応）
      .replace(EMOJI_REGEX, '')
      .replace(/\s+/g, ' ') // 連続するスペースを1つのスペースに置換
      .trim() // 先頭と末尾のスペースを削除
      // サロゲートペアを考慮した切り詰め
      .slice(0, 160)
  );
};

export const getAboutPageStructured = ({
  name,
  description,
}: {
  name: string;
  description: string;
}): WithContext<AboutPage> => {
  return {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: name,
    description: description,
    author: {
      ...AUTHOR,
    },
  };
};

export const getProfilePageStructured = (): WithContext<ProfilePage> => {
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      ...AUTHOR,
    },
  };
};

export const getWebPageStructured = ({
  name,
  description,
  listItem,
  includeOrganization = false,
}: {
  name: string;
  description: string;
  listItem?: ListItem[];
  includeOrganization?: boolean;
}): WithContext<WebPage> => {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: name,
    description: description,
    ...(listItem
      ? {
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: listItem,
          },
        }
      : {}),
    ...(includeOrganization
      ? {
          about: {
            '@type': 'Organization',
            name: SITE_NAME,
            url: SITE_URL,
          },
        }
      : {}),
  };
};

export const getBlogPostingStructured = (post: Post, popularity?: PopularityDetail): WithContext<BlogPosting> => {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': getPermalink(post.slug),
    },
    headline: post.title,
    datePublished: convertToISO8601WithTimezone(post.date),
    dateModified: convertToISO8601WithTimezone(post.updated || post.date),
    ...(post.tags ? { keywords: post.tags } : {}),
    author: AUTHOR_REF,
    description: getDescriptionText(post.content),
    image: [getBlogPostingImage(post)],
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: {
        '@type': 'ImageObject',
        url: AUTHOR_ICON,
        width: '400',
        height: '400',
      },
    },
    inLanguage: 'ja',
    ...(popularity?.hatena
      ? {
          interactionStatistic: {
            '@type': 'InteractionCounter',
            interactionType: { '@type': 'ShareAction' },
            userInteractionCount: popularity.hatena,
            interactionService: {
              '@type': 'WebSite',
              name: 'Hatena Bookmark',
              url: 'https://b.hatena.ne.jp/',
            },
          },
        }
      : {}),
  };
};

export const getBreadcrumbStructured = (post: Post) => {
  const itemListElement: ListItem[] = [
    {
      '@type': 'ListItem',
      position: 1,
      name: SITE_NAME,
      item: SITE_URL,
    },
  ];

  if (post.tags && post.tags.length > 0) {
    const tags = post.tags[0];
    itemListElement.push({
      '@type': 'ListItem',
      position: 2,
      name: tags,
      item: tagPermalink(tags),
    });
  }

  itemListElement.push({
    '@type': 'ListItem',
    position: itemListElement.length + 1,
    name: post.title,
  });

  const structure: WithContext<BreadcrumbList> = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    name: 'パンくずリスト',
    itemListElement: itemListElement,
  };

  return structure;
};

/**
 * @see https://developers.google.com/search/docs/appearance/structured-data/logo?hl=ja
 * @see https://developers.google.com/search/docs/appearance/structured-data/organization?hl=ja
 */
export const getOrganizationStructured = (): WithContext<Organization> => {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: AUTHOR_ICON,
    description: SITE_DESCRIPTION,
    // 国より細かい住所(都道府県・市区町村・番地)、email、telephone は入れない。公開している連絡先はお問い合わせフォームだけで、個人の連絡先を載せるかは運営者の判断になるため
    // contactPoint も入れない。url の宛先にする /contact を作らないため
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'JP',
    },
  };
};

/**
 * @see https://developers.google.com/search/docs/appearance/site-names?hl=ja
 */
export const getWebSiteStructured = (): WithContext<WebSite> => {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: ['b.0218.jp'],
    url: SITE_URL,
  };
};

export const getCollectionPageStructured = ({
  name,
  description,
}: {
  name: string;
  description: string;
}): WithContext<CollectionPage> => {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: name,
    description: description,
  };
};

/** activities.json の work 1件を、種別に応じた schema.org 型へ変換する */
const getActivityWorkItem = (
  work: ActivityWork,
  company: ActivityCompany | undefined,
): PresentationDigitalDocument | Article | Event => {
  const publisher = company
    ? {
        '@type': 'Organization' as const,
        name: company.name,
        url: company.url,
      }
    : undefined;

  switch (work.type) {
    case 'slide':
      return {
        '@type': 'PresentationDigitalDocument',
        name: work.title,
        url: work.url,
        author: AUTHOR_REF,
        ...(publisher ? { publisher } : {}),
      };
    case 'blog':
      return {
        '@type': 'Article',
        headline: work.title,
        url: work.url,
        author: AUTHOR_REF,
        ...(publisher ? { publisher } : {}),
      };
    case 'event':
      return {
        '@type': 'Event',
        name: work.title,
        url: work.url,
        performer: AUTHOR_REF,
        ...(work.date ? { startDate: convertToISO8601WithTimezone(work.date) } : {}),
        ...(publisher ? { organizer: publisher } : {}),
      };
  }
};

/** 登壇資料・寄稿記事・イベント登壇の活動実績一覧を ItemList として出力する */
export const getActivitiesStructured = (activities: Activities): WithContext<ItemList> => {
  const companyById = new Map(activities.companies.map((company) => [company.id, company]));

  // event は activities.json 側のデータが不完全なため、出力対象から一時的に除外する
  const itemListElement: ListItem[] = activities.works
    .filter((work) => work.type !== 'event')
    .map((work, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: getActivityWorkItem(work, work.companyId ? companyById.get(work.companyId) : undefined),
    }));

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: '登壇・執筆実績',
    itemListElement,
  };
};
