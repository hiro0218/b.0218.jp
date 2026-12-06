// @vitest-environment node
import { existsSync } from 'node:fs';
import path from 'node:path';
import { hasPublicEntry, listFiles, readRepoFile, ROOT, TEST_OR_STORY } from './repoFiles';

// panda.config.mts が import で辿る範囲は、`@/` が解決されるか未確認のため相対 import のまま(docs/conventions/typescript.md)
const PANDA_CONFIG_FILES = /^src\/ui\/(styled\/theme\/|lib\/fonts\.ts)/;
const RELATIVE_SPECIFIER = /(?:from|import\()\s*'(\.{1,2}\/[^']*)'/g;

function listSources(): string[] {
  return listFiles(['src/*.ts', 'src/*.tsx']).filter(
    (file) => !TEST_OR_STORY.test(file) && !PANDA_CONFIG_FILES.test(file),
  );
}

/**
 * 相対 import してよいのは、配置型 B の組(公開入口 `Name.tsx` と内部実装 `Name/`)の中だけ。
 * 入口から `Name/` の下へ、`Name/` の中どうし、`Name/` の中から入口へ
 */
function isInsideModule(file: string, target: string): boolean {
  const dir = path.dirname(file);
  const name = path.basename(file).replace(/\.[jt]sx?$/, '');
  const isEntry = target === path.join(dir, name) || target.startsWith(`${path.join(dir, name)}/`);

  const hasEntry = hasPublicEntry(dir, (entry) => existsSync(path.join(ROOT, entry)));
  const isInternal = hasEntry && (target.startsWith(`${dir}/`) || target === dir);

  return isEntry || isInternal;
}

test('本番の相対 import は、配置型 B の入口と内部実装の間だけにする(それ以外は @/ の絶対パス)', () => {
  const violations: string[] = [];

  for (const file of listSources()) {
    const text = readRepoFile(file);
    for (const [, specifier] of text.matchAll(RELATIVE_SPECIFIER)) {
      const target = path.posix.join(path.posix.dirname(file), specifier);
      if (!isInsideModule(file, target))
        violations.push(`${file}: '${specifier}' -> @/${target.replace(/^src\//, '')}`);
    }
  }

  expect(violations).toEqual([]);
});
