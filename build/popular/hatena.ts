import { SITE_URL } from '@/constants';
import { isObject } from '@/lib/utils/isObject';
import { readDist } from '~/build/shared/dist';
import * as Log from '~/build/shared/logger';

const HATENA_API_URL = 'https://bookmark.hatenaapis.com/count/entries';
const MAX_URLS = 50;

/** ブックマーク数が 1 以上の記事の slug と件数を返す */
export const getBookmarkArticles = async (): Promise<Record<string, number>> => {
  const urls = (await readDist('posts-list')).map((post) => `${SITE_URL}/${post.slug}.html`);
  const apiUrls = Array.from(
    { length: Math.ceil(urls.length / MAX_URLS) },
    (_, i) => `${HATENA_API_URL}?url=${urls.slice(i * MAX_URLS, (i + 1) * MAX_URLS).join('&url=')}`,
  );
  const result: Record<string, number> = {};

  await Promise.all(
    apiUrls.map(async (url) => {
      const json: unknown = await (await fetch(url)).json();

      if (!isObject(json)) return;

      for (const [entryUrl, count] of Object.entries(json)) {
        if (typeof count === 'number' && count > 0) {
          result[entryUrl.replace(`${SITE_URL}/`, '').replace('.html', '')] = count;
        }
      }
    }),
  );

  Log.info('Get bookmarked articles from Hatena Bookmark');

  return result;
};
