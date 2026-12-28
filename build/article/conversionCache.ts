import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isObject } from '@/lib/utils/isObject';
import type { Post } from '@/types/source';
import { hashSources, hashString, listSources } from '~/build/shared/hashSources';
import { BUILD_PATHS } from '~/build/shared/paths';
import { type LinkPreviewCache, renderingFields } from './linkPreviewCache';
import type { RawPost } from './raw';

type CacheEntry = {
  key: string;
  links: string[];
  post: Post;
};

type PostConversionCache = {
  entries: Record<string, CacheEntry>;
  version: string;
};

// post の中身までは確かめない。版(version)が変換のソースから作るハッシュなので、版が合えば同じ変換が書いた値である
const isCacheEntry = (value: unknown): value is CacheEntry =>
  isObject(value) && typeof value.key === 'string' && Array.isArray(value.links) && isObject(value.post);

const CACHE_SCHEMA_VERSION = 'post-conversion-v2';
const CACHE_FILE = path.join(BUILD_PATHS.cache, 'post-conversion.json');

const PIPELINE_ENTRY_POINTS = [path.join(__dirname, 'convert.ts'), path.join(__dirname, 'markdownToHtmlString.ts')];

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }

  if (isObject(value)) {
    return `{${Object.entries(value)
      .sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`)
      .join(',')}}`;
  }

  return JSON.stringify(value);
}

/** 変換の出力を決めるファイルと、npm パッケージの版を返す */
export function listPipelineSources(): ReturnType<typeof listSources> {
  return listSources(PIPELINE_ENTRY_POINTS);
}

export function createPostConversionCacheVersion(): string {
  return hashString(stableStringify([CACHE_SCHEMA_VERSION, hashSources(PIPELINE_ENTRY_POINTS)]));
}

/** links はこの記事の変換が使ったリンクプレビューの URL。キャッシュから消えた URL はキーの入力からも落ちるので、キーが変わる */
export function createRawPostCacheKey(
  raw: RawPost,
  version: string,
  linkPreviewCache: LinkPreviewCache,
  links: readonly string[],
): string {
  // リンクプレビュー全体を版に入れない。1 件の増加や期限切れで、全記事を再変換するため
  const usedPreviews: LinkPreviewCache = new Map();
  for (const url of links) {
    const entry = linkPreviewCache.get(url);
    if (entry) {
      usedPreviews.set(url, entry);
    }
  }

  return hashString(
    stableStringify({
      version,
      raw,
      links: renderingFields(usedPreviews),
    }),
  );
}

export function loadPostConversionCache(version: string): PostConversionCache {
  try {
    const cache: unknown = JSON.parse(readFileSync(CACHE_FILE, 'utf-8'));
    if (isObject(cache) && cache.version === version && isObject(cache.entries)) {
      const entries = Object.entries(cache.entries).filter((entry): entry is [string, CacheEntry] =>
        isCacheEntry(entry[1]),
      );
      return { version, entries: Object.fromEntries(entries) };
    }
  } catch {
    // キャッシュがない、または壊れている場合は作り直す。
  }

  return { version, entries: {} };
}

export function savePostConversionCache(cache: PostConversionCache): void {
  mkdirSync(BUILD_PATHS.cache, { recursive: true });
  writeFileSync(CACHE_FILE, JSON.stringify(cache), 'utf-8');
}
