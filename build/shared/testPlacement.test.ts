// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

// TEST_PLACEMENT_ROOT は、過去のコミットを展開した木に検査を当てて、検出力を確かめるときだけ使う
const ROOT = process.env.TEST_PLACEMENT_ROOT ?? path.resolve(__dirname, '../..');

const TEST_FILE = /\.test\.[cm]?[jt]sx?$/;

// 隣に対象のファイルを持たないテスト。どれもリポジトリ全体か複数の部品を横断して検査するので、1 つのファイルに結びつかない
const WITHOUT_SUBJECT = new Set([
  // 文書と、package.json・oxlint.config.mts・Skill の記述との対応を検査する
  'build/shared/docConfigSync.test.ts',
  'build/shared/docPaths.test.ts',
  // src・build の全ファイルのコメントと、全テストの題・全 story の name を検査する
  'build/shared/japaneseText.test.ts',
  'build/shared/publicEntries.test.ts',
  'build/shared/relativeImports.test.ts',
  'build/shared/storyCoverage.test.ts',
  'build/shared/suppressions.test.ts',
  'build/shared/testGlobals.test.ts',
  'build/shared/testPlacement.test.ts',
  // UI の全 story の play を jsdom で実行する
  'src/stories/storybook-interactions.test.tsx',
]);

function listFiles(): string[] {
  return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
  })
    .split('\n')
    .filter((file) => file && !file.startsWith('.claude/') && existsSync(path.join(ROOT, file)));
}

const files = listFiles();
const tests = files.filter((file) => TEST_FILE.test(file));

test('テストは対象と同じディレクトリに置き、ファイル名を対象の名前 + .test にする(結合テストは .integration.test)', () => {
  const nonTests = new Set(files.filter((file) => !TEST_FILE.test(file)).map((file) => file.replace(/\.[^./]+$/, '')));

  const orphans = tests.filter((file) => {
    const subject = file.replace(/(\.integration)?\.test\.[cm]?[jt]sx?$/, '');
    return !WITHOUT_SUBJECT.has(file) && !nonTests.has(subject) && !nonTests.has(`${subject}/index`);
  });

  expect(orphans).toEqual([]);
});

test('テストを __tests__・__test__ ディレクトリに置かない', () => {
  expect(tests.filter((file) => /(^|\/)__tests?__\//.test(file))).toEqual([]);
});

test('現在時刻を読むテストは、vi.setSystemTime で時刻を固定する', () => {
  const unfixed = tests.filter((file) => {
    const text = readFileSync(path.join(ROOT, file), 'utf8');
    return /new Date\(\s*\)|Date\.now\(\)/.test(text) && !/vi\.setSystemTime\(/.test(text);
  });

  expect(unfixed).toEqual([]);
});
