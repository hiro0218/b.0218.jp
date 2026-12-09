import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { FILENAME_POSTS } from '@/constants';
import { createEagerSource } from '@/lib/distLoader/eagerSource';
import { isObject } from '@/lib/utils/isObject';
import { isStringArray } from '@/lib/utils/isStringArray';
import type { Post, PostSummary } from '@/types/source';
import postsListData from '~/dist/posts-list.json';

const VALID_SLUG_PATTERN = /^[\w-]+$/;
const POSTS_DIR = path.join(process.cwd(), 'dist', FILENAME_POSTS);

function isOptional(value: unknown, type: 'string' | 'boolean'): boolean {
  return value === undefined || typeof value === type;
}

/** PostSummary と Post が共通に持つフィールドを検証する */
function hasPostSummaryFields(value: Record<string, unknown>): boolean {
  return (
    typeof value.title === 'string' &&
    typeof value.slug === 'string' &&
    typeof value.date === 'string' &&
    isStringArray(value.tags) &&
    isOptional(value.updated, 'string') &&
    isOptional(value.noindex, 'boolean')
  );
}

function isPost(value: unknown): value is Post {
  return (
    isObject(value) &&
    hasPostSummaryFields(value) &&
    typeof value.content === 'string' &&
    isOptional(value.note, 'string') &&
    isOptional(value.unlisted, 'boolean')
  );
}

function isPostSummaryArray(value: unknown): value is PostSummary[] {
  return Array.isArray(value) && value.every((item) => isObject(item) && hasPostSummaryFields(item));
}

function isFileNotFound(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** ファイルが無い場合は null を返す。読めない・壊れた dist は throw して見逃さない */
function readPost(slug: string): Post | null {
  const filename = `${slug}.json`;
  let parsed: unknown;

  try {
    parsed = JSON.parse(readFileSync(path.join(POSTS_DIR, filename), 'utf-8'));
  } catch (error) {
    if (isFileNotFound(error)) return null;
    throw new Error(`[dist/post] Failed to read ${filename}`, { cause: error });
  }

  if (!isPost(parsed)) throw new Error(`[dist/post] Invalid data in ${filename}`);
  return parsed;
}

// 不在のファイルも null として記録し、同じ slug でファイルを読み直さない
const postCache = new Map<string, Post | null>();

/**
 * slug から Post を取得する。
 * slug が URL-safe パターンに合わない、もしくは対応するファイルが無い場合は null。
 * パターンが `/` と `.` を含む slug を弾くため、dist/posts の外は読まない。
 */
export function getPostBySlug(slug: string): Post | null {
  if (!VALID_SLUG_PATTERN.test(slug)) return null;
  if (!postCache.has(slug)) postCache.set(slug, readPost(slug));
  return postCache.get(slug) ?? null;
}

/** 記事ページを生成する slug の一覧。一覧に載せない記事(unlisted)も含むので、一覧用には使わない */
export function getPostSlugs(): string[] {
  return readdirSync(POSTS_DIR)
    .filter((file) => file.endsWith('.json'))
    .map((file) => path.basename(file, '.json'));
}

/** PostList (date 降順の PostSummary[]) を取得する。 */
export const getPostsListJson = createEagerSource(postsListData, isPostSummaryArray, 'posts-list');
