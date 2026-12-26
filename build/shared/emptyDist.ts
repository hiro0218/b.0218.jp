import { writeDist } from './dist';
import { EMPTY_DIST } from './distFiles';
import * as Log from './logger';

const isDistName = (name: string): name is keyof typeof EMPTY_DIST => Object.hasOwn(EMPTY_DIST, name);

async function main() {
  for (const name of Object.keys(EMPTY_DIST).filter(isDistName)) {
    await writeDist(name, EMPTY_DIST[name]);
  }
}

// CI 以外では書かずに失敗する。手元の dist/ は prebuild が作った本物で、空の内容で上書きすると記事が消えるため
if (process.env.CI) {
  void main();
} else {
  Log.error('dist:empty は CI でだけ dist/ を書く。手元では npm run prebuild を実行する');
  process.exitCode = 1;
}
