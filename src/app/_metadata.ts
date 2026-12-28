import type { Metadata } from 'next/types';
import { SCREEN_IMAGE, SITE_DESCRIPTION, SITE_FEED_PATH, SITE_NAME, SITE_URL, X_ACCOUNT } from '@/constants';

export const openGraph: Metadata['openGraph'] = {
  type: 'website',
  url: SITE_URL,
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  locale: 'ja_JP',
  images: [
    {
      url: SCREEN_IMAGE,
      alt: SITE_NAME,
    },
  ],
};

// Next.js は alternates・twitter を、ページの指定で丸ごと置き換える（layout の値と混ぜない）。指定するページは、次の値を含める
export const feedAlternateTypes = { 'application/rss+xml': SITE_FEED_PATH };

export const twitterDefaults = {
  card: 'summary',
  site: `@${X_ACCOUNT}`,
  creator: `@${X_ACCOUNT}`,
} satisfies Metadata['twitter'];

type GetMetadataProps = Pick<Metadata, 'alternates' | 'openGraph' | 'twitter' | 'robots' | 'other'> & {
  title: string;
  description: string;
  url: string;
};

export const getMetadata = ({
  title,
  description,
  url,
  alternates,
  openGraph: customOpenGraph,
  twitter,
  robots,
  other,
}: GetMetadataProps): Metadata => {
  /**
   * layout.tsx の template (%s | ${SITE_NAME}) を使用するため、title のみを返すが、OpenGraph では完全なタイトルを設定
   */
  const fullTitle = `${title} | ${SITE_NAME}`;

  return {
    title,
    description,
    alternates: {
      canonical: url,
      types: feedAlternateTypes,
      ...alternates,
    },
    openGraph: {
      ...openGraph,
      url,
      title: fullTitle,
      description,
      ...customOpenGraph,
    },
    twitter: { ...twitterDefaults, ...twitter },
    robots,
    other,
  };
};
