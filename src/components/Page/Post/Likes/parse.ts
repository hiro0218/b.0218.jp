import { isObject } from '@/lib/utils/isObject';

export type Like = {
  id: string;
  url: string;
  authorName: string;
  authorPhoto: string | null;
};

export const LIKE_PROPERTY = 'like-of';

function matchString(value: unknown, pattern: RegExp): string | null {
  return typeof value === 'string' && pattern.test(value) ? value : null;
}

function formatLikeId(wmId: unknown, url: string): string {
  return typeof wmId === 'string' || typeof wmId === 'number' ? String(wmId) : url;
}

function parseLike(value: unknown): Like | null {
  if (!isObject(value) || value['wm-private'] === true || value['wm-property'] !== LIKE_PROPERTY) return null;

  const url = matchString(value.url, /^https?:\/\//);
  if (!url) return null;

  const author = isObject(value.author) ? value.author : {};

  return {
    id: formatLikeId(value['wm-id'], url),
    url,
    authorName: typeof author.name === 'string' && author.name !== '' ? author.name : '匿名',
    authorPhoto: matchString(author.photo, /^https:\/\//),
  };
}

/**
 * webmention.io の mentions.jf2 応答から like-of だけを取り出す
 */
export function parseLikes(input: unknown): Like[] {
  if (!isObject(input) || !Array.isArray(input.children)) return [];

  return input.children.flatMap((child) => parseLike(child) ?? []);
}
