import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildSync } from 'esbuild';

// process.cwd() から求めない。metafile のパスは absWorkingDir からの相対になるので、テストが cwd を差し替えるとハッシュの入力が変わるため
const REPO_ROOT = path.resolve(__dirname, '..', '..');

export function hashString(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** entry から import を辿ったファイルと package-lock.json を返す(リポジトリ直下からの相対パス)。一覧を手で持たない */
export function listSources(entryPoints: string[]): string[] {
  const { metafile } = buildSync({
    entryPoints,
    absWorkingDir: REPO_ROOT,
    bundle: true,
    write: false,
    metafile: true,
    platform: 'node',
    logLevel: 'silent',
    // npm のパッケージは辿らず package-lock.json で代表させる。別名(@/・~/)の接頭辞を正規表現で並べて外部扱いを決めない。別名が増えたとき、そのファイルがハッシュの入力から黙って落ちるため
    packages: 'external',
    // outdir を省かない。entry が複数あると esbuild が要求する(write: false なので何も書かれない)
    outdir: REPO_ROOT,
  });

  return [...Object.keys(metafile.inputs), 'package-lock.json'].sort();
}

/** 解決できない import があると esbuild が throw する。握りつぶして一覧を空や一部にしない。ソースの変更がハッシュに反映されなくなり、古いキャッシュを使い続けるため */
export function hashSources(entryPoints: string[]): string {
  const sources = listSources(entryPoints).map(
    (file) => `${file}\n${readFileSync(path.join(REPO_ROOT, file), 'utf-8')}`,
  );

  return hashString(sources.join('\n'));
}
