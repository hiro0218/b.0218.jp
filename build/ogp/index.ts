import { type ChildProcess, spawn } from 'node:child_process';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import * as Log from '~/build/shared/logger';

import { OGP_CONFIG } from './config';
import { generateScreenshots, prepareScreenshots } from './screenshot-generator';

const READY_TIMEOUT = 30000;
const READY_CHECK_INTERVAL = 500;
const HEALTH_CHECK_TIMEOUT = 2000;
const SHUTDOWN_TIMEOUT = 5000;

function spawnServer(): ChildProcess {
  Log.info('OGP Server', 'Starting...');

  const server = spawn('node', ['--require', 'esbuild-register', join(__dirname, 'server.tsx')], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  server.stdout.on('data', (data: Buffer) => {
    const message = data.toString().trim();
    if (message) {
      Log.info('[Server]', message);
    }
  });
  server.stderr.on('data', (data: Buffer) => {
    const message = data.toString().trim();
    if (message) {
      Log.error('[Server]', message);
    }
  });

  return server;
}

async function waitForServer(): Promise<void> {
  Log.info('OGP Server', `Waiting for ready at ${OGP_CONFIG.serverUrl}...`);

  const startTime = Date.now();

  while (Date.now() - startTime < READY_TIMEOUT) {
    try {
      const response = await fetch(OGP_CONFIG.serverUrl, { signal: AbortSignal.timeout(HEALTH_CHECK_TIMEOUT) });

      if (response.ok) {
        Log.info('OGP Server', 'Ready');
        return;
      }
    } catch {
      await sleep(READY_CHECK_INTERVAL);
    }
  }

  throw new Error(`Server not ready after ${READY_TIMEOUT}ms`);
}

async function stopServer(server: ChildProcess): Promise<void> {
  Log.info('OGP Server', 'Stopping...');
  server.kill('SIGTERM');

  // unref にしない。子プロセスが stopServer の前に死んでいると exit が来ず、待つものが無くなって exit 0 で終わり、失敗が隠れる
  let shutdownTimer: NodeJS.Timeout | undefined;

  await Promise.race([
    new Promise<void>((resolve) => {
      server.once('exit', () => resolve());
    }),
    new Promise<void>((resolve) => {
      shutdownTimer = setTimeout(resolve, SHUTDOWN_TIMEOUT);
    }),
  ]);
  clearTimeout(shutdownTimer);
  Log.info('OGP Server', 'Stopped');
}

async function main(): Promise<void> {
  const posts = await prepareScreenshots();
  // 撮る記事が無いときは、サーバーもブラウザも起動しない
  if (posts.length === 0) {
    return;
  }

  const server = spawnServer();

  try {
    await waitForServer();
    Log.info('OGP Generation', 'Generating screenshots...');
    await generateScreenshots(posts);
    Log.info('OGP Generation', 'Completed successfully');
  } finally {
    await stopServer(server);
  }
}

main().catch((error: unknown) => {
  Log.error('OGP Generation', 'Failed:', error);
  process.exit(1);
});
