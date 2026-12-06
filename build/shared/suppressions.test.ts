// @vitest-environment node
import { listFiles, readRepoFile } from './repoFiles';

const SELF = 'build/shared/suppressions.test.ts';

// 上限(以下なら通る)にしない。減らした分の枠が残ると、別の抑制を黙って足せる
const EXPECTED = [
  { name: 'oxlint-disable・eslint-disable', pattern: /\b(?:oxlint|eslint)-disable\b/g, count: 11 },
  { name: 'stylelint-disable', pattern: /\bstylelint-disable\b/g, count: 35 },
  { name: '@ts-ignore・@ts-nocheck', pattern: /@ts-(?:ignore|nocheck)\b/g, count: 0 },
  { name: '@ts-expect-error', pattern: /@ts-expect-error\b/g, count: 2 },
  { name: 'as unknown as', pattern: /\bas\s+unknown\s+as\b/g, count: 13 },
];

const sources = listFiles(['src', 'build', 'scripts', 'tests', '.storybook'])
  .filter((file) => /\.(?:[cm]?[jt]sx?|css)$/.test(file))
  .map((file) => ({ file, text: readRepoFile(file) }));

test.each(EXPECTED)('$name の数が増減した場合、失敗する($count 件)', ({ pattern, count }) => {
  const found = sources
    .filter(({ file }) => file !== SELF)
    .flatMap(({ file, text }) => Array.from(text.matchAll(pattern), () => file));

  // 増えた場合は、抑制や型の言い換えを足さずに原因を直す。減った場合は、EXPECTED の数を下げる
  expect(found.length, found.join('\n')).toBe(count);
});

test('lint の抑制コメントは、-- のあとに理由を書く', () => {
  const unexplained = sources
    .filter(({ file }) => /\.[cm]?[jt]sx?$/.test(file))
    .flatMap(({ file, text }) =>
      text
        .split('\n')
        .flatMap((line, index) =>
          /(?:\/\/|\/\*)\s*(?:ox|es)lint-disable/.test(line) && !/ -- \S/.test(line) ? [`${file}:${index + 1}`] : [],
        ),
    );

  expect(unexplained).toEqual([]);
});
