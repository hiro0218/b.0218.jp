import * as os from 'node:os';
import { BUILD_PATHS } from '~/build/shared/paths';

const PORT = 3000;
const workerCount = Math.min(os.cpus().length, Number.parseInt(process.env.OGP_WORKERS || '4', 10));
const pagesPerWorker = Number.parseInt(process.env.OGP_PAGES_PER_WORKER || '8', 10);

if (workerCount <= 0) {
  throw new Error('OGP_WORKERS must be a positive integer');
}

if (pagesPerWorker <= 0) {
  throw new Error('OGP_PAGES_PER_WORKER must be a positive integer');
}

/** 環境変数から読む値と、複数のファイルが読む値だけを置く。1 つのファイルだけが使う値は、そのファイルに置く */
export const OGP_CONFIG = {
  port: PORT,
  serverUrl: `http://localhost:${PORT}`,
  workerCount,
  pagesPerWorker,
  outputDir: BUILD_PATHS.ogpImages,
  outputExt: 'jpg',
  force: process.env.OGP_FORCE === 'true',
  debug: process.env.DEBUG === 'true',
};
