import { htmlToDOM } from 'html-react-parser';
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
import { GFM_ALERT_CLASS_NAME, parseAlertData } from '@/lib/domain/embeddedContent';
import { getTagsWithCount } from '@/lib/source/tag';
import { getPrimaryCategory } from '@/lib/tag/category';
import { getTagCategoriesJson } from '@/lib/tag/derived';
import { tagPermalink } from '@/lib/tag/navigation';
import { getRoutableTags } from '@/lib/tag/routing';
import { convertToISO8601WithTimezone, getLastModifiedDate } from '@/lib/utils/date';
import { getPermalink } from '@/lib/utils/url';
import type {
  Activities,
  ActivityCompany,
  ActivityWork,
  PopularityDetail,
  Post,
  TagCategoryName,
} from '@/types/source';

// Emoji_Component をそのまま消さない。数字・#・* もこの property に含まれ、説明文から消えるため
const EMOJI_REGEX = /(?![#*0-9])[\p{Extended_Pictographic}\p{Emoji_Component}]/gu;

const KNOWS_ABOUT_LIMIT = 10;
const SCHEMA_IMAGE_BY_CATEGORY: Record<TagCategoryName, string> = {
  development: `${SITE_URL}/thumbnail/develop.png`,
  technology: `${SITE_URL}/thumbnail/tech.png`,
  other: `${SITE_URL}/thumbnail/note.png`,
};
const SCHEMA_IMAGE_FALLBACK = `${SITE_URL}/thumbnail/etc.png`;
const SCHEMA_IMAGE_MOVIE = `${SITE_URL}/thumbnail/movie.png`;
const MOVIE_TAGS = new Set(['名探偵コナン']);

/** 記事・活動実績など、簡略化した Person 参照を必要とする箇所で共有する */
const AUTHOR_REF = {
  '@type': 'Person',
  '@id': AUTHOR_URL,
  name: AUTHOR_NAME,
  url: `${SITE_URL}/about`,
} as const;

const AUTHOR = {
  '@type': 'Person',
  '@id': AUTHOR_URL,
  name: AUTHOR_NAME,
  image: AUTHOR_ICON,
  url: `${SITE_URL}/about`,
  sameAs: [...Object.values(URL)],
  jobTitle: 'Frontend Developer',
  knowsAbout: getTagsWithCount()
    .filter((tag) => getTagCategoriesJson()[tag.name] === 'development')
    .slice(0, KNOWS_ABOUT_LIMIT)
    .map((tag) => tag.name),
  description: 'バックエンド開発を経て、CSS設計・Web標準・アクセシビリティを探求するフロントエンドエンジニア',
} as const;

export const getBlogPostingImage = (post: Pick<Post, 'tags'>): string => {
  if (post.tags.some((tag) => MOVIE_TAGS.has(tag))) return SCHEMA_IMAGE_MOVIE;

  const category = getPrimaryCategory(post.tags, getTagCategoriesJson());

  return category ? SCHEMA_IMAGE_BY_CATEGORY[category] : SCHEMA_IMAGE_FALLBACK;
};

// instanceof で判定しない。html-react-parser が re-export するクラスは、内部で使うインスタンスと一致しないため
type TextTreeNode = {
  type: string;
  data?: string;
  name?: string;
  attribs?: { class?: string };
  children?: readonly TextTreeNode[];
};

function getVisibleText(nodes: readonly TextTreeNode[]): string {
  return nodes.map(getNodeText).join('');
}

function getNodeText(node: TextTreeNode): string {
  if (node.type === 'text') return node.data ?? '';

  // 注意枠を他の script と一緒に捨てない。本文が JSON に入っていて、画面には文章として出るため
  if (node.attribs?.class === GFM_ALERT_CLASS_NAME) return getAlertText(node);

  // iframe の中身を読まない。代替の HTML が文字列のまま説明文に混ざるため
  if (node.type !== 'tag' || node.name === 'iframe') return '';

  return getVisibleText(node.children ?? []);
}

function getAlertText(node: TextTreeNode): string {
  const alert = parseAlertData(node.children?.[0]?.data ?? '');

  return alert ? getVisibleText(htmlToDOM(alert.data.text)) : '';
}

export const getDescriptionText = (postContent: string): string => {
  // 正規表現でタグを消さない。文字参照が残り、属性値の中の > で切れた残りが混ざるため
  const text = getVisibleText(htmlToDOM(postContent)).replace(EMOJI_REGEX, '').replace(/\s+/g, ' ').trim();

  // UTF-16 の単位で切らない。サロゲートペアの片方だけが残るため
  return Array.from(text).slice(0, 160).join('');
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
    name,
    description,
    author: AUTHOR,
  };
};

export const getProfilePageStructured = (): WithContext<ProfilePage> => {
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: AUTHOR,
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
    name,
    description,
    ...(listItem && { mainEntity: { '@type': 'ItemList', itemListElement: listItem } }),
    ...(includeOrganization && { about: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL } }),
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
    dateModified: convertToISO8601WithTimezone(getLastModifiedDate(post.date, post.updated)),
    keywords: post.tags,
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
    ...(popularity?.hatena && {
      interactionStatistic: {
        '@type': 'InteractionCounter',
        interactionType: { '@type': 'ShareAction' },
        userInteractionCount: popularity.hatena,
        interactionService: { '@type': 'WebSite', name: 'Hatena Bookmark', url: 'https://b.hatena.ne.jp/' },
      },
    }),
  };
};

export const getBreadcrumbStructured = (post: Post): WithContext<BreadcrumbList> => {
  // タグ別ページのある最初のタグだけを中間の階層にする。ページの無いタグを階層にしない。item が 404 の URL を指すため
  const crumbs = [
    { name: SITE_NAME, item: SITE_URL },
    ...post.tags
      .filter((tag) => getRoutableTags().some(({ name }) => name === tag))
      .slice(0, 1)
      .map((tag) => ({ name: tag, item: tagPermalink(tag) })),
    { name: post.title },
  ];

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    name: 'パンくずリスト',
    itemListElement: crumbs.map((crumb, index): ListItem => ({ '@type': 'ListItem', position: index + 1, ...crumb })),
  };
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
    name,
    description,
  };
};

const getActivityWorkItem = (
  work: ActivityWork,
  company: ActivityCompany | undefined,
): PresentationDigitalDocument | Article | Event => {
  // 組織が無いときは undefined のまま置く。JSON.stringify が undefined のキーを出力から落とす
  const organization = company && { '@type': 'Organization' as const, name: company.name, url: company.url };

  switch (work.type) {
    case 'slide':
      return {
        '@type': 'PresentationDigitalDocument',
        name: work.title,
        url: work.url,
        author: AUTHOR_REF,
        publisher: organization,
      };
    case 'blog':
      return { '@type': 'Article', headline: work.title, url: work.url, author: AUTHOR_REF, publisher: organization };
    case 'event':
      return {
        '@type': 'Event',
        name: work.title,
        url: work.url,
        performer: AUTHOR_REF,
        ...(work.date && { startDate: convertToISO8601WithTimezone(work.date) }),
        organizer: organization,
      };
    default:
      return work.type satisfies never;
  }
};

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
