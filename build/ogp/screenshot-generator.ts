import { fork } from 'node:child_process';
import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';

import { readDist } from '~/build/shared/dist';
import * as Log from '~/build/shared/logger';

import { OGP_CONFIG } from './config';
import type { Post, WorkerMessage } from './types';

export function selectPostsWithoutImages<PostLike extends { slug: string }>(
  posts: PostLike[],
  existingFiles: string[],
  ext: string,
): PostLike[] {
  const existingSet = new Set(existingFiles);
  return posts.filter((post) => !existingSet.has(`${post.slug}.${ext}`));
}

type Progress = { total: number; completed: number; failedPosts: string[] };

/** screenshot-worker を 1 つ起動し、終了を待つ。異常終了ならエラーの文言を、正常終了なら null を返す */
function runWorker(posts: Post[], progress: Progress): Promise<string | null> {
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
async function runWorkers(posts: Post[]): Promise<void> {
  const workerCount = Math.min(OGP_CONFIG.workerCount, posts.length);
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

export async function generateScreenshots(): Promise<void> {
  await mkdir(OGP_CONFIG.outputDir, { recursive: true });

  // runtime 用の Source（getPostsListJson）は使わず、search と同じく readDist で読む。使うと dist の静的 import が build とそのテストに入る
  const allPosts = await readDist('posts-list');

  if (allPosts.length === 0) {
    Log.info('OGP Generation', 'No posts to process');
    return;
  }

  const posts = OGP_CONFIG.force
    ? allPosts
    : selectPostsWithoutImages(allPosts, await readdir(OGP_CONFIG.outputDir), OGP_CONFIG.outputExt);

  if (posts.length === 0) {
    Log.info('OGP Generation', `All ${allPosts.length} posts already have OGP images, skipping`);
    return;
  }

  const skipped = allPosts.length - posts.length;
  if (skipped > 0) {
    Log.info('OGP Generation', `Skipping ${skipped} posts with existing images, generating ${posts.length}`);
  }

  await runWorkers(posts);
  Log.info('OGP Generation', 'Screenshot generation completed successfully');
}
