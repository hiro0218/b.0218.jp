import { SITE_URL } from '@/constants';
import { isObject } from '@/lib/utils/isObject';
import { readDist } from '~/build/shared/dist';
import * as Log from '~/build/shared/logger';

type HatenaResult = Record<string, number>;

const HATENA_API_URL = 'https://bookmark.hatenaapis.com/count/entries';
const MAX_URLS = 50;

/**
 * URLをチャンクに分割する
 */
function chunkUrls(urls: string[], max: number): string[][] {
  return urls.reduce<string[][]>((acc, url, index) => {
    const chunkIndex = Math.floor(index / max);
    if (!acc[chunkIndex]) {
      acc[chunkIndex] = [];
    }
    acc[chunkIndex].push(url);
    return acc;
  }, []);
}

/**
 * HatenaのAPI URLを作成
 */
function createHatenaApiUrls(chunkedUrls: string[][]): string[] {
  return chunkedUrls.map((chunkedUrl) => `${HATENA_API_URL}?url=${chunkedUrl.join('&url=')}`);
}

export const getBookmarkArticles = async () => {
  const postList = await readDist('posts-list');
  const urls = postList.map((post) => `${SITE_URL}/${post.slug}.html`);
  const chunkedUrls = chunkUrls(urls, MAX_URLS);
  const hatenaApiUrls = createHatenaApiUrls(chunkedUrls);

  const hatenaApiResult: HatenaResult = {};

  await Promise.all(
    hatenaApiUrls.map(async (url) => {
      const res = await fetch(url);
      const json: unknown = await res.json();
      if (!isObject(json)) return;
      for (const [entryUrl, count] of Object.entries(json)) {
        if (typeof count === 'number') hatenaApiResult[entryUrl] = count;
      }
    }),
  );

  const hatenaApiResultWithSlug = Object.keys(hatenaApiResult).reduce<Record<string, number>>((acc, key) => {
    const bookmarkCount = hatenaApiResult[key];
    if (bookmarkCount > 0) {
      const slug = key.replace(`${SITE_URL}/`, '').replace('.html', '');
      acc[slug] = bookmarkCount;
    }
    return acc;
  }, {});

  Log.info('Get bookmarked articles from Hatena Bookmark');

  return hatenaApiResultWithSlug;
};
