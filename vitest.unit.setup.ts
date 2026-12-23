import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';

const DIST = path.join(import.meta.dirname, 'dist');

function assertOutsideDist(target: unknown): void {
  const file = String(target);
  if (file !== DIST && !file.startsWith(DIST + path.sep)) return;
  // code を ENOENT にする。dist が無い CI と同じ失敗にし、「ファイルが無い」を扱う実装の分岐も同じに動かすため
  throw Object.assign(
    new Error(
      `ENOENT: テストから本物の ${path.relative(import.meta.dirname, file)} は読めない。CI には無いので、vi.mock('node:fs') などで差し替える`,
    ),
    { code: 'ENOENT' },
  );
}

const { readFileSync, readdirSync } = fs;
const { readFile, readdir } = fs.promises;

Object.assign(fs, {
  readFileSync: (...args: Parameters<typeof readFileSync>) => {
    assertOutsideDist(args[0]);
    return readFileSync(...args);
  },
  readdirSync: (...args: Parameters<typeof readdirSync>) => {
    assertOutsideDist(args[0]);
    return readdirSync(...args);
  },
});
Object.assign(fs.promises, {
  readFile: async (...args: Parameters<typeof readFile>) => {
    assertOutsideDist(args[0]);
    return readFile(...args);
  },
  readdir: async (...args: Parameters<typeof readdir>) => {
    assertOutsideDist(args[0]);
    return readdir(...args);
  },
});
// import { readFileSync } from 'node:fs' の形にも差し替えを届ける
syncBuiltinESMExports();
