import { readFile, unlink } from 'node:fs/promises';
import { loadEnvConfig } from '@next/env';
import type { Activities, Post } from '@/types/source';
import { writeDist } from '~/build/shared/dist';
import * as Log from '~/build/shared/logger';
import { BUILD_PATHS } from '~/build/shared/paths';
import { copyDir } from './copyDir';
import { buildPost } from './post';
import { buildTerm } from './term';
import { toPostSummary } from './toPostSummary';

loadEnvConfig(BUILD_PATHS.root);

async function buildPostList(posts: Post[]): Promise<void> {
  await writeDist('posts-list', toPostSummary(posts));
}

async function copyFiles(): Promise<void> {
  await copyDir(BUILD_PATHS.articleImages, BUILD_PATHS.publicImages);
  Log.info('Copy _article/images -> public/images');
}

async function writeActivitiesJson(): Promise<void> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- activities の shape は src の Source(isActivities)が SSG で検証する。build で同じ検証を二重に持たない
  const activities = JSON.parse(await readFile(BUILD_PATHS.activitiesJson, 'utf8')) as Activities;
  await writeDist('activities', activities);
}

async function removeLegacyArticleArtifacts(): Promise<void> {
  await unlink(`${BUILD_PATHS.dist}/uniqueChars.ts`).catch(() => undefined);
}

void (async () => {
  const posts = await buildPost();
  await Promise.all([
    buildTerm(posts),
    buildPostList(posts),
    copyFiles(),
    writeActivitiesJson(),
    removeLegacyArticleArtifacts(),
  ]);
})();
