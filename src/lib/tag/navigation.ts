import { SITE_URL } from '@/constants';
import { tagUrlPath } from '@/lib/tag/url';

/** 1 ページ目は番号を付けず、同じ内容の URL を 2 つ作らない */
export function tagPath(name: string, page = 1): `/tags/${string}` {
  const path = `/tags/${tagUrlPath(name)}` as const;
  return page <= 1 ? path : `${path}/${page}`;
}

export function tagPermalink(name: string, page = 1): string {
  return `${SITE_URL}${tagPath(name, page)}`;
}

export function tagFeedPath(name: string): `/tags/${string}/feed.xml` {
  return `${tagPath(name)}/feed.xml`;
}

export function tagFeedPermalink(name: string): string {
  return `${SITE_URL}${tagFeedPath(name)}`;
}
