import { readFileSync } from 'node:fs';
import pLimit from 'p-limit';
import type { Post } from '@/types/source';
import { writeDistPosts } from '~/build/shared/dist';
import * as Log from '~/build/shared/logger';
import { BUILD_PATHS } from '~/build/shared/paths';
import {
  createPostConversionCacheVersion,
  createRawPostCacheKey,
  loadPostConversionCache,
  savePostConversionCache,
} from './conversionCache';
import { convertRawPost } from './convert';
import { loadCache, saveCache } from './linkPreviewCache';
import { createMarkdownToNoteHtmlString, createMarkdownToPostHtmlString } from './markdownToHtmlString';
import { buildTagNormalizationMap, normalizeTags } from './normalizeTag';
import { buildPage } from './page';
import { isValidFrontmatter, parseFrontmatter, type RawPost, tryToIso } from './raw';
import { getMarkdownFiles, getSlug } from './utils';
import { isListed, SAMPLE_POST_SLUG, SAMPLE_POSTS_EXCLUSION_ENV } from './visibility';

const POST_CONCURRENCY = 4;

function readRawPost(file: string): RawPost | null {
  const { frontmatter, markdown } = parseFrontmatter(readFileSync(`${BUILD_PATHS.posts}/${file}`, 'utf-8'));
  if (!isValidFrontmatter(frontmatter)) {
    Log.info(`Skip post with invalid frontmatter: ${file}`);
    return null;
  }

  return {
    slug: getSlug(file),
    markdown,
    title: frontmatter.title.trim(),
    date: tryToIso(frontmatter.date) ?? '',
    updated: tryToIso(frontmatter.updated),
    note: typeof frontmatter.note === 'string' ? frontmatter.note : undefined,
    tags: Array.isArray(frontmatter.tags) ? frontmatter.tags.filter((t): t is string => typeof t === 'string') : [],
    noindex: typeof frontmatter.noindex === 'boolean' ? frontmatter.noindex : undefined,
  };
}

/** 変換キャッシュに当たらない記事だけを変換し、Page も同じリンクプレビューのキャッシュで変換する */
async function convertPosts(rawPosts: RawPost[]): Promise<Post[]> {
  // 投稿間で共有し、重複する link-preview 断片がキャッシュヒットするようにする
  const sharedCache = loadCache();
  const cacheVersion = createPostConversionCacheVersion();
  const conversionCache = loadPostConversionCache(cacheVersion);
  const nextCacheEntries: typeof conversionCache.entries = {};
  const limit = pLimit(POST_CONCURRENCY);
  const postHtmlProcessor = createMarkdownToPostHtmlString({ sharedCache });
  const noteHtmlProcessor = createMarkdownToNoteHtmlString();
  const markdownToPostHtml = (md: string, usedLinks?: Set<string>) => limit(() => postHtmlProcessor(md, usedLinks));
  const markdownToNoteHtml = (md: string) => limit(() => noteHtmlProcessor(md));
  const converted = new Map<RawPost, { post: Post; links: string[] }>();

  const posts = await Promise.all(
    rawPosts.map(async (raw) => {
      const cached = conversionCache.entries[raw.slug];
      if (cached?.key === createRawPostCacheKey(raw, sharedCache, cached?.links ?? [])) {
        nextCacheEntries[raw.slug] = cached;
        return cached.post;
      }

      const usedLinks = new Set<string>();
      const post = await convertRawPost(raw, {
        markdownToPostHtml: (md) => markdownToPostHtml(md, usedLinks),
        markdownToNoteHtml,
      });
      converted.set(raw, { post, links: [...usedLinks] });
      return post;
    }),
  );
  // Page の変換を saveCache の後ろ(index.ts の並列段)に置かない。Page だけが使う link-preview が保存されず、毎回取得し直すため
  await buildPage(markdownToPostHtml);

  // キーは変換の後で作る。前だと取得したリンクプレビューが入らないため
  for (const [raw, { post, links }] of converted) {
    nextCacheEntries[raw.slug] = { key: createRawPostCacheKey(raw, sharedCache, links), links, post };
  }
  saveCache(sharedCache);
  savePostConversionCache({ version: cacheVersion, entries: nextCacheEntries });
  Log.info(`Post conversion cache: ${rawPosts.length - converted.size} hit, ${converted.size} miss`);

  return posts;
}

export async function buildPost(): Promise<Post[]> {
  const files = await getMarkdownFiles(BUILD_PATHS.posts, 1);
  const rawPosts: RawPost[] = [];
  const unlistedSlugs = new Set<string>();
  // モジュールの先頭で評価しない。import 時に決まると、index.ts の loadEnvConfig より先になり、.env の IS_DEVELOPMENT が効かないため
  const visibilityCtx = { now: new Date(), isContentPreview: process.env.IS_DEVELOPMENT === 'true' };

  // 生成する側を指定しない。指定を持たないローカルと PR のプレビューで、サンプル記事が生成されなくなるため
  const excludesSamplePosts = process.env[SAMPLE_POSTS_EXCLUSION_ENV] === 'true';

  for (const file of files) {
    const raw = readRawPost(file);
    if (!raw) continue;

    if (excludesSamplePosts && raw.slug === SAMPLE_POST_SLUG) {
      Log.info(`Skip sample post: ${file}`);
      continue;
    }

    // 変換から外さない。外すと記事ページが生成されず、公開前に直リンクで確かめられない
    if (!isListed(raw, visibilityCtx)) {
      Log.info(`Unlisted future-dated post: ${file}`);
      unlistedSlugs.add(raw.slug);
    }
    rawPosts.push(raw);
  }

  const posts = await convertPosts(rawPosts);
  posts.sort((a, b) => b.date.localeCompare(a.date));

  // タグを正規化（異なる表記を統一）。公開前の記事の表記で、公開済みの記事のタグ表記が決まらないよう、一覧に載せる記事だけで map を作る
  const normalizationMap = buildTagNormalizationMap(posts.filter((post) => !unlistedSlugs.has(post.slug)));
  const normalizedPosts = posts.map((post) => ({
    ...post,
    tags: normalizeTags(post.tags, normalizationMap),
    // unlisted は変換キャッシュの Post に入れない。公開日を過ぎた次のビルドで、キャッシュに当たったまま一覧に載らなくなるため
    ...(unlistedSlugs.has(post.slug) && { unlisted: true }),
  }));

  // 記事単位の個別JSONファイルを生成。一覧に載せない記事も書く(記事ページの生成元)
  await writeDistPosts(normalizedPosts);

  return normalizedPosts.filter((post) => !post.unlisted);
}
