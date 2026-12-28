import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import path from 'node:path';
import { buildSync } from 'esbuild';
import { isObject } from '@/lib/utils/isObject';

// process.cwd() から求めない。metafile のパスは absWorkingDir からの相対になるので、テストが cwd を差し替えるとハッシュの入力が変わるため
const REPO_ROOT = path.resolve(__dirname, '..', '..');

type LockedPackage = {
  version?: string;
  integrity?: string;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

/** package-lock.json の packages。キーは `node_modules/<名前>` の形のパス */
export type LockedPackages = Record<string, LockedPackage>;

// packages の各値までは確かめない。npm が書くファイルで、形が違えば版の一覧を作る段で落ちる
const isLockfile = (value: unknown): value is { packages: LockedPackages } =>
  isObject(value) && isObject(value.packages);

export function hashString(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** entry から import を辿り、リポジトリのファイル(直下からの相対パス)と、npm パッケージの import 指定を返す。一覧を手で持たない */
function traceImports(entryPoints: string[]): { files: string[]; specifiers: string[] } {
  const { metafile } = buildSync({
    entryPoints,
    absWorkingDir: REPO_ROOT,
    bundle: true,
    write: false,
    metafile: true,
    platform: 'node',
    logLevel: 'silent',
    // npm のパッケージの中は辿らず、package-lock.json の記録で代表させる。別名(@/・~/)の接頭辞を正規表現で並べて外部扱いを決めない。別名が増えたとき、そのファイルがハッシュの入力から黙って落ちるため
    packages: 'external',
    // outdir を省かない。entry が複数あると esbuild が要求する(write: false なので何も書かれない)
    outdir: REPO_ROOT,
  });
  const specifiers = Object.values(metafile.inputs).flatMap(({ imports }) =>
    imports.filter((imported) => imported.external).map((imported) => imported.path),
  );

  return { files: Object.keys(metafile.inputs).sort(), specifiers };
}

const toPackageName = (specifier: string): string =>
  specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/');

/** importer から見える name の置き場所を、Node と同じく内側の node_modules から外側へ探す */
function findInstalledPath(name: string, importer: string, packages: LockedPackages): string | undefined {
  const candidate = path.posix.join(importer, 'node_modules', name);
  if (Object.hasOwn(packages, candidate)) {
    return candidate;
  }
  if (importer === '') {
    return undefined;
  }

  const outer = importer.slice(0, Math.max(0, importer.lastIndexOf('/node_modules/')));
  return findInstalledPath(name, outer, packages);
}

/**
 * import 指定のパッケージと、その依存を辿った全パッケージの版を返す。
 * package-lock.json 全体をハッシュに入れない。lint やテストの道具の更新でも、記事の変換と OGP 画像を全件作り直すため
 */
export function listLockedVersions(specifiers: readonly string[], packages: LockedPackages): string[] {
  const visited = new Set<string>();
  const visit = (installedPath: string): void => {
    if (visited.has(installedPath)) {
      return;
    }
    visited.add(installedPath);

    const { dependencies, optionalDependencies, peerDependencies } = packages[installedPath];
    for (const name of Object.keys({ ...dependencies, ...optionalDependencies, ...peerDependencies })) {
      // 見つからない依存は飛ばす。この環境に入らない optional と、省略できる peer が package-lock.json に載らないため
      const found = findInstalledPath(name, installedPath, packages);
      if (found !== undefined) {
        visit(found);
      }
    }
  };

  for (const specifier of specifiers) {
    if (isBuiltin(specifier)) {
      continue;
    }
    const name = toPackageName(specifier);
    const installedPath = findInstalledPath(name, '', packages);
    // ソースが直接 import するパッケージが無いときは飛ばさない。版がハッシュに入らず、更新しても古いキャッシュを使い続けるため
    if (installedPath === undefined) {
      throw new Error(`package-lock.json に ${name} が無い`);
    }
    visit(installedPath);
  }

  return [...visited].sort().map((installedPath) => {
    const { version, integrity } = packages[installedPath];
    return `${installedPath}@${version} ${integrity}`;
  });
}

/** entry から作るハッシュの入力を返す。files は import を辿ったファイル(リポジトリ直下からの相対パス)、lockedVersions は import する npm パッケージとその依存の版 */
export function listSources(entryPoints: string[]): { files: string[]; lockedVersions: string[] } {
  const { files, specifiers } = traceImports(entryPoints);
  const lockfile: unknown = JSON.parse(readFileSync(path.join(REPO_ROOT, 'package-lock.json'), 'utf-8'));
  if (!isLockfile(lockfile)) {
    throw new Error('package-lock.json に packages が無い');
  }

  return { files, lockedVersions: listLockedVersions(specifiers, lockfile.packages) };
}

/** 解決できない import があると esbuild が throw する。握りつぶして一覧を空や一部にしない。ソースの変更がハッシュに反映されなくなり、古いキャッシュを使い続けるため */
export function hashSources(entryPoints: string[]): string {
  const { files, lockedVersions } = listSources(entryPoints);
  const sources = files.map((file) => `${file}\n${readFileSync(path.join(REPO_ROOT, file), 'utf-8')}`);

  return hashString([...sources, ...lockedVersions].join('\n'));
}
