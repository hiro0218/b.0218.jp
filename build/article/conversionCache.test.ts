import { expect, test } from 'vitest';
import { listPipelineSources } from './conversionCache';

test('変換が import するファイルの場合、build と src のソースを返す', () => {
  const { files } = listPipelineSources();

  expect(files).toContain('build/article/convert.ts');
  expect(files).toContain('build/article/markdownToHtmlString/rehype0218.ts');
  expect(files).toContain('src/lib/domain/embeddedContent.ts');
});

test('変換が import しないファイルの場合、node_modules と page.ts を返さない', () => {
  const { files } = listPipelineSources();

  expect(files.filter((file) => file.includes('node_modules'))).toEqual([]);
  expect(files).not.toContain('build/article/page.ts');
});

test('変換が import するパッケージの場合、そのパッケージと依存の版を返す', () => {
  const { lockedVersions } = listPipelineSources();

  expect(lockedVersions.some((line) => line.startsWith('node_modules/unified@'))).toBe(true);
  expect(lockedVersions.some((line) => line.startsWith('node_modules/vfile@'))).toBe(true);
});

test('変換が import しないパッケージの場合、lint とテストの道具の版を返さない', () => {
  const { lockedVersions } = listPipelineSources();

  expect(lockedVersions.filter((line) => /^node_modules\/(oxlint|vitest|secretlint)@/.test(line))).toEqual([]);
});
