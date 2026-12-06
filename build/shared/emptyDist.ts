import { EMPTY_DIST, writeDist } from './dist';
import * as Log from './logger';

async function main() {
  for (const [name, data] of Object.entries(EMPTY_DIST)) {
    await writeDist(name as keyof typeof EMPTY_DIST, data as never);
  }
}

// CI 以外では書かずに失敗する。手元の dist/ は prebuild が作った本物で、空の内容で上書きすると記事が消えるため
if (process.env.CI) {
  void main();
} else {
  Log.error('dist:empty は CI でだけ dist/ を書く。手元では npm run prebuild を実行する');
  process.exitCode = 1;
}
