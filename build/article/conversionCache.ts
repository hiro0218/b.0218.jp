import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { buildSync } from 'esbuild';
import { isObject } from '@/lib/utils/isObject';
import type { Post } from '@/types/source';
import { BUILD_PATHS } from '~/build/shared/paths';
import { type LinkPreviewCache, renderingFields } from './linkPreviewCache';
import type { RawPost } from './raw';

type CacheEntry = {
  key: string;
  post: Post;
};

type PostConversionCache = {
  entries: Record<string, CacheEntry>;
  version: string;
};

// post の中身までは確かめない。版(version)が変換の入力から作るハッシュなので、版が合えば同じ変換が書いた値である
const isCacheEntry = (value: unknown): value is CacheEntry =>
  isObject(value) && typeof value.key === 'string' && isObject(value.post);

const CACHE_SCHEMA_VERSION = 'post-conversion-v1';
const CACHE_FILE = path.join(BUILD_PATHS.cache, 'post-conversion.json');

// process.cwd() から求めない。metafile のパスは absWorkingDir からの相対になるので、post.test.ts のように cwd を差し替えると版の入力が変わるため
const REPO_ROOT = path.resolve(__dirname, '..', '..');

function hashString(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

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

/** 変換の出力を決めるファイルを、convert.ts と markdownToHtmlString.ts から import を辿って集める(リポジトリ直下からの相対パス)。一覧を手で持たない */
export function listPipelineSources(): Array<string> {
  const { metafile } = buildSync({
    entryPoints: [path.join(__dirname, 'convert.ts'), path.join(__dirname, 'markdownToHtmlString.ts')],
    absWorkingDir: REPO_ROOT,
    bundle: true,
    write: false,
    metafile: true,
    platform: 'node',
    logLevel: 'silent',
    // npm のパッケージは辿らず package-lock.json で代表させる。別名(@/・~/)の接頭辞を正規表現で並べて外部扱いを決めない。別名が増えたとき、そのファイルが版の入力から黙って落ちるため
    packages: 'external',
    // outdir を省かない。entry が複数あると esbuild が要求する(write: false なので何も書かれない)
    outdir: REPO_ROOT,
  });

  return [...Object.keys(metafile.inputs), 'package-lock.json'].sort();
}

/** 解決できない import があると esbuild が throw する。握りつぶして一覧を空や一部にしない。ソースの変更が版に反映されなくなり、古い変換結果を使い続けるため */
export function hashPipelineSources(): string {
  const sources = listPipelineSources().map((file) => `${file}\n${readFileSync(path.join(REPO_ROOT, file), 'utf-8')}`);

  return hashString(sources.join('\n'));
}

export function createPostConversionCacheVersion(sourceHash: string, linkPreviewCache: LinkPreviewCache): string {
  const linkPreviewHash = hashString(stableStringify(renderingFields(linkPreviewCache)));

  return hashString(stableStringify([CACHE_SCHEMA_VERSION, sourceHash, linkPreviewHash]));
}

export function createRawPostCacheKey(raw: RawPost, version: string): string {
  return hashString(
    stableStringify({
      version,
      raw,
    }),
  );
}

export function loadPostConversionCache(version: string): PostConversionCache {
  try {
    const cache: unknown = JSON.parse(readFileSync(CACHE_FILE, 'utf-8'));
    if (isObject(cache) && cache.version === version && isObject(cache.entries)) {
      const entries: Record<string, CacheEntry> = {};
      for (const [key, entry] of Object.entries(cache.entries)) {
        if (isCacheEntry(entry)) entries[key] = entry;
      }
      return { version, entries };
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
