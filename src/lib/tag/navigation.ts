import { SITE_URL } from '@/constants';
import { tagUrlPath } from '@/lib/tag/url';

export function tagPath(name: string): `/tags/${string}` {
  return `/tags/${tagUrlPath(name)}`;
}

export function tagPermalink(name: string): string {
  return `${SITE_URL}${tagPath(name)}`;
}

export function tagFeedPath(name: string): `/tags/${string}/feed.xml` {
  return `${tagPath(name)}/feed.xml`;
}

export function tagFeedPermalink(name: string): string {
  return `${SITE_URL}${tagFeedPath(name)}`;
}
