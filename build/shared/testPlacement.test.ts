// @vitest-environment node
import { listFiles, readRepoFile } from './repoFiles';

const TEST_FILE = /\.test\.[cm]?[jt]sx?$/;

// 隣に対象のファイルを持たないテスト。どれもリポジトリ全体か複数の部品を横断して検査するので、1 つのファイルに結びつかない
const WITHOUT_SUBJECT = new Set([
  // 文書と、package.json・oxlint.config.mts・Skill の記述との対応を検査する
  'build/shared/docConfigSync.test.ts',
  'build/shared/docPaths.test.ts',
  // src・build・scripts の全ファイルの delete 演算子を検査する
  'build/shared/deleteOperator.test.ts',
  // src・build・workflow の全ファイルの書き方の約束と、デザイントークンどうしの対応を検査する
  'build/shared/sourceConventions.test.ts',
  'build/shared/designTokens.test.ts',
  // src・build の全ファイルのコメントと、全テストの題・全 story の name を検査する
  'build/shared/japaneseText.test.ts',
  'build/shared/publicEntries.test.ts',
  // src の全 CSS と CSS テンプレートの transition・animation を検査する
  'build/shared/reducedMotion.test.ts',
  'build/shared/relativeImports.test.ts',
  'build/shared/storyCoverage.test.ts',
  'build/shared/suppressions.test.ts',
  'build/shared/testGlobals.test.ts',
  'build/shared/testPlacement.test.ts',
  // UI の全 story の play を jsdom で実行する
  'src/stories/storybook-interactions.test.tsx',
]);

const files = listFiles().filter((file) => !file.startsWith('.claude/'));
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
    const text = readRepoFile(file);
    return /new Date\(\s*\)|Date\.now\(\)/.test(text) && !/vi\.setSystemTime\(/.test(text);
  });

  expect(unfixed).toEqual([]);
});
