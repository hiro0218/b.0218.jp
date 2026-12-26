import { existsSync } from 'node:fs';
import path from 'node:path';
import { EMPTY_DIST } from './distFiles';
import * as Log from './logger';
import { BUILD_PATHS } from './paths';

// predev で prebuild を走らせず、有無だけを確かめる。prebuild は _article の submodule を追跡ブランチの最新へ進めるため、dev のたびには実行しない
const missing = Object.keys(EMPTY_DIST)
  .map((name) => `${name}.json`)
  .filter((file) => !existsSync(path.join(BUILD_PATHS.dist, file)));

if (missing.length > 0) {
  Log.error(`dist/ に ${missing.join(', ')} が無い。先に npm run prebuild を実行する`);
  process.exitCode = 1;
}
