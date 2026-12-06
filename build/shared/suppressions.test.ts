// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const SELF = 'build/shared/suppressions.test.ts';

// 上限(以下なら通る)にしない。減らした分の枠が残ると、別の抑制を黙って足せる
const EXPECTED = [
  { name: 'oxlint-disable・eslint-disable', pattern: /\b(?:oxlint|eslint)-disable\b/g, count: 13 },
  { name: 'stylelint-disable', pattern: /\bstylelint-disable\b/g, count: 12 },
  { name: '@ts-ignore・@ts-nocheck', pattern: /@ts-(?:ignore|nocheck)\b/g, count: 0 },
  { name: '@ts-expect-error', pattern: /@ts-expect-error\b/g, count: 2 },
  { name: 'as unknown as', pattern: /\bas\s+unknown\s+as\b/g, count: 13 },
];

function listSources(): Array<string> {
  return execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', 'src', 'build', 'scripts', 'tests', '.storybook'],
    { cwd: ROOT, encoding: 'utf8' },
  )
    .split('\n')
    .filter((file) => file !== SELF && /\.(?:[cm]?[jt]sx?|css)$/.test(file) && existsSync(path.join(ROOT, file)));
}

const sources = listSources().map((file) => ({ file, text: readFileSync(path.join(ROOT, file), 'utf8') }));

test.each(EXPECTED)('$name の数が増減した場合、失敗する($count 件)', ({ pattern, count }) => {
  const found = sources.flatMap(({ file, text }) => Array.from(text.matchAll(pattern), () => file));

  // 増えた場合は、抑制や型の言い換えを足さずに原因を直す。減った場合は、EXPECTED の数を下げる
  expect(found.length, found.join('\n')).toBe(count);
});
