// @vitest-environment node
import ts from 'typescript';
import { lineOf, listFiles, parseSource, readRepoFile, TEST_OR_STORY } from './repoFiles';

// oxlint の typescript/no-dynamic-delete にしない。`delete obj[key]` しか検出せず、`delete obj.key` と `delete obj['key']` を通すため
const files = listFiles(['src', 'build', 'scripts']).filter(
  (file) => /\.[cm]?[jt]sx?$/.test(file) && !file.endsWith('.d.ts') && !TEST_OR_STORY.test(file),
);

function deleteExpressions(file: string): string[] {
  // \u を含むファイルは外さない。TypeScript のパーサーは、Unicode エスケープで書いた delete も delete 式にする
  if (!/\bdelete\b|\\u/.test(readRepoFile(file))) return [];
  const source = parseSource(file);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isDeleteExpression(node)) found.push(`${file}:${lineOf(source, node.getStart(source))}`);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

test('本番コードで delete 演算子を使わない(キーを足し引きする辞書は Map にし、除外はスプレッドの残りで作る)', () => {
  expect(files.flatMap(deleteExpressions)).toEqual([]);
});
