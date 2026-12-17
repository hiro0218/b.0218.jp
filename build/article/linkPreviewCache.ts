import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isObject } from '@/lib/utils/isObject';
import { BUILD_PATHS } from '~/build/shared/paths';

/** 取得した OGP。card は取得元の値のまま持ち、キャッシュから読むときだけ既知の値に絞る */
export type Ogp = Partial<Record<'title' | 'description' | 'image' | 'card', string>>;

type CacheEntry = Record<keyof Ogp, string | null> & { fetchedAt: number; error?: boolean };

export type LinkPreviewCache = Map<string, CacheEntry>;

type CachedOgp = { kind: 'miss' } | { kind: 'error' } | { kind: 'hit'; ogp: Ogp };

const CACHE_FILE = join(BUILD_PATHS.cache, 'link-preview.json');

/** 成功は 30 日、失敗は 1 日（ミリ秒） */
const SUCCESS_TTL = 30 * 24 * 60 * 60 * 1000;
const ERROR_TTL = 24 * 60 * 60 * 1000;

const OGP_CARDS = new Set(['summary', 'summary_large_image', 'app', 'player']);

const isCacheEntry = (value: unknown): value is CacheEntry =>
  isObject(value) &&
  typeof value.fetchedAt === 'number' &&
  (value.error === undefined || typeof value.error === 'boolean');

const isExpired = (entry: CacheEntry): boolean =>
  Date.now() - entry.fetchedAt > (entry.error ? ERROR_TTL : SUCCESS_TTL);

const pruneExpiredEntries = (cache: LinkPreviewCache): void => {
  for (const [key, entry] of cache) {
    if (isExpired(entry)) cache.delete(key);
  }
};

export const normalizeURL = (url: string): string => {
  const { protocol, hostname, pathname, search } = new URL(url);
  return `${protocol}//${hostname}${pathname}${search}`;
};

/** ファイルが無い、または JSON が壊れている場合は空の Map を返す */
export const loadCache = (): LinkPreviewCache => {
  try {
    const parsed: unknown = JSON.parse(readFileSync(CACHE_FILE, 'utf-8'));
    if (!isObject(parsed)) return new Map();

    const cache: LinkPreviewCache = new Map();
    for (const [key, value] of Object.entries(parsed)) {
      if (isCacheEntry(value)) {
        cache.set(key, value);
      }
    }
    pruneExpiredEntries(cache);
    return cache;
  } catch {
    return new Map();
  }
};

export const saveCache = (cache: LinkPreviewCache): void => {
  pruneExpiredEntries(cache);
  mkdirSync(BUILD_PATHS.cache, { recursive: true });
  writeFileSync(CACHE_FILE, JSON.stringify(Object.fromEntries(cache), null, 2), 'utf-8');
};

/** card は既知の値だけを返す */
const toOgp = ({ title, description, image, card }: CacheEntry): Ogp => ({
  ...(title != null && { title }),
  ...(description != null && { description }),
  ...(image != null && { image }),
  ...(card != null && OGP_CARDS.has(card) && { card }),
});

/** 有効期限内のエントリを引く。期限切れのエントリは消して miss とする */
export const lookupOgp = (cache: LinkPreviewCache, url: string): CachedOgp => {
  const key = normalizeURL(url);
  const entry = cache.get(key);
  if (!entry) return { kind: 'miss' };
  if (isExpired(entry)) {
    cache.delete(key);
    return { kind: 'miss' };
  }
  if (entry.error) return { kind: 'error' };

  const ogp = toOgp(entry);
  return Object.keys(ogp).length === 0 ? { kind: 'miss' } : { kind: 'hit', ogp };
};

/** ogp が null のエントリは取得の失敗として記録する。ビルド時のデータ構造のため、Map を直接変更する */
export const setCacheEntry = (cache: LinkPreviewCache, url: string, ogp: Ogp | null): void => {
  const fields = ogp ?? {};
  cache.set(normalizeURL(url), {
    title: fields.title ?? null,
    description: fields.description ?? null,
    image: fields.image ?? null,
    card: fields.card ?? null,
    fetchedAt: Date.now(),
    ...(ogp === null && { error: true }),
  });
};

/** 記事ごとの変換キャッシュのキーの入力。fetchedAt を含めない。取得し直すたびに変わり、描画が同じでも記事を再変換するため。残りの項目を名前で列挙しない。CacheEntry に項目が増えたとき、キーの入力から黙って落ちて古い変換結果を使い続けるため */
export const renderingFields = (cache: LinkPreviewCache): unknown =>
  [...cache].sort(([keyA], [keyB]) => keyA.localeCompare(keyB)).map(([key, { fetchedAt, ...rest }]) => [key, rest]);
