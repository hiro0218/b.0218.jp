import { fork } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';

import { readDist } from '~/build/shared/dist';
import { hashSources, hashString } from '~/build/shared/hashSources';
import * as Log from '~/build/shared/logger';
import { BUILD_PATHS } from '~/build/shared/paths';

import { OGP_CONFIG } from './config';
import type { RenderJob, WorkerMessage } from './types';

const CACHE_DIR = join(BUILD_PATHS.cache, 'ogp');
/** 画像の見た目を決めるコードの入口。ここから import を辿ったファイルが変わると、全記事を撮り直す */
const RENDER_ENTRY_POINTS = [join(__dirname, 'server.tsx'), join(__dirname, 'screenshot-worker.ts')];

type Progress = { total: number; completed: number; failedPosts: string[] };

/** screenshot-worker を 1 つ起動し、終了を待つ。異常終了ならエラーの文言を、正常終了なら null を返す */
function runWorker(posts: RenderJob[], progress: Progress): Promise<string | null> {
  const worker = fork(join(__dirname, 'screenshot-worker.ts'));
  let completed = 0;

  worker.on('message', (message: WorkerMessage) => {
    switch (message.kind) {
      case 'completed':
        completed++;
        progress.completed++;
        if (progress.completed === 1 || progress.completed % 100 === 0 || progress.completed === progress.total) {
          Log.info('Generating OGP Images', `(${progress.completed}/${progress.total})`);
        }
        break;
      case 'failed':
        Log.error('Worker Error', `${message.slug}: ${message.error}`);
        progress.failedPosts.push(`  - ${message.slug}: ${message.error}`);
        break;
      case 'crashed':
        Log.error('Worker Error', `unknown: ${message.error}`);
        break;
      default:
        message satisfies never;
    }
  });
  worker.send(posts);

  return new Promise((resolve) => {
    worker.once('exit', (code) => {
      if (code === 0) {
        resolve(null);
        return;
      }

      const error = `Worker exited with code ${code}, ${posts.length - completed} tasks incomplete`;
      Log.error('Worker Pool', error);
      resolve(error);
    });
  });
}

/** 記事を worker の数に分けて撮る。異常終了した worker があれば、全 worker の終了を待ってから reject する */
export async function generateScreenshots(posts: RenderJob[]): Promise<void> {
  const workerCount = Math.min(OGP_CONFIG.workerCount, Math.ceil(posts.length / OGP_CONFIG.pagesPerWorker));
  const postsPerWorker = Math.ceil(posts.length / workerCount);
  const progress: Progress = { total: posts.length, completed: 0, failedPosts: [] };

  Log.info(
    'Starting OGP Generation',
    `Total: ${posts.length}, Workers: ${workerCount}, Pages per worker: ${OGP_CONFIG.pagesPerWorker}`,
  );

  const results = await Promise.all(
    Array.from({ length: workerCount }, (_, i) =>
      runWorker(posts.slice(i * postsPerWorker, (i + 1) * postsPerWorker), progress),
    ),
  );
  const errors = results.filter((error) => error !== null);

  if (errors.length > 0) {
    throw new Error(`Worker failures:\n${errors.join('\n')}`);
  }

  Log.info('OGP Images Generation', 'All workers completed');

  if (progress.failedPosts.length > 0) {
    Log.warn(
      'OGP Generation Summary',
      `${progress.failedPosts.length} post(s) failed:\n${progress.failedPosts.join('\n')}`,
    );
  }
}

/** キャッシュに画像があれば出力へ戻して true を返す */
async function restoreImage({ cachePath, outputPath }: RenderJob): Promise<boolean> {
  if (!existsSync(cachePath)) {
    return false;
  }
  await copyFile(cachePath, outputPath);
  return true;
}

/** どの記事も参照しない画像を消す。消さないと、デプロイの workflow が引き継ぐキャッシュが増え続ける */
async function pruneCache(jobs: readonly RenderJob[]): Promise<void> {
  const used = new Set(jobs.map((job) => basename(job.cachePath)));
  const unused = (await readdir(CACHE_DIR)).filter((file) => !used.has(file));
  await Promise.all(unused.map((file) => unlink(join(CACHE_DIR, file))));
}

/** 全記事のうち、キャッシュにある画像は出力へ戻し、撮る必要がある記事を返す */
export async function prepareScreenshots(): Promise<RenderJob[]> {
  await mkdir(BUILD_PATHS.ogpImages, { recursive: true });
  await mkdir(CACHE_DIR, { recursive: true });

  // runtime 用の Source（getPostsListJson）は使わず、search と同じく readDist で読む。使うと dist の静的 import が build とそのテストに入る
  const posts = await readDist('posts-list');
  const renderVersion = hashSources(RENDER_ENTRY_POINTS);
  const jobs = posts.map(({ slug, title, tags }) => ({
    slug,
    title,
    tags,
    cachePath: join(CACHE_DIR, `${hashString(JSON.stringify([renderVersion, title, tags]))}.${OGP_CONFIG.outputExt}`),
    outputPath: join(BUILD_PATHS.ogpImages, `${slug}.${OGP_CONFIG.outputExt}`),
  }));
  await pruneCache(jobs);

  // 出力に画像があるかで飛ばさない。タイトルや見た目を変えても、古い画像や代替フォントの画像が残る
  const restored = await Promise.all(jobs.map(async (job) => !OGP_CONFIG.force && (await restoreImage(job))));
  const pending = jobs.filter((_, index) => !restored[index]);

  Log.info('OGP Generation', `${jobs.length - pending.length} images reused, ${pending.length} to render`);

  return pending;
}
