// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// TEST_GLOBALS_ROOT は、過去のコミットを展開した木に検査を当てて、検出力を確かめるときだけ使う
const ROOT = process.env.TEST_GLOBALS_ROOT ?? path.resolve(__dirname, '../..');

const GLOBAL_OBJECTS = new Set(['window', 'globalThis', 'global', 'self']);
// vitest.config.mts の restoreMocks・unstubGlobals が各テストの前に戻すもの
const RESTORED_EACH_TEST = new Set(['stubGlobal', 'spyOn']);

function listTests(): Array<string> {
  return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.test.ts', '*.test.tsx'], {
    cwd: ROOT,
    encoding: 'utf8',
  })
    .split('\n')
    .filter((file) => file && !file.startsWith('.claude/') && existsSync(path.join(ROOT, file)));
}

function calleeName(node: ts.CallExpression): string | undefined {
  const { expression } = node;
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  return undefined;
}

/** 置き換えを書いた場所。テストの中か beforeEach なら戻されたあとに効く。トップレベルと beforeAll は、最初のテストの前に戻されて消える */
function placement(node: ts.Node): 'top-level' | 'beforeAll' | 'ok' {
  for (let current = node.parent; current; current = current.parent) {
    if (!ts.isArrowFunction(current) && !ts.isFunctionExpression(current) && !ts.isFunctionDeclaration(current))
      continue;
    // describe の本体と vi.hoisted・vi.mock の工場は、テストを集める時に走るので、トップレベルと同じに扱う
    const call = current.parent;
    if (call && ts.isCallExpression(call) && ['describe', 'hoisted', 'mock'].includes(calleeName(call) ?? '')) continue;
    if (ts.isFunctionDeclaration(current)) return 'ok';
    if (call && ts.isCallExpression(call) && calleeName(call) === 'beforeAll') return 'beforeAll';
    return 'ok';
  }
  return 'top-level';
}

function findViolations(file: string): Array<string> {
  const text = readFileSync(path.join(ROOT, file), 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const violations: Array<string> = [];
  const at = (node: ts.Node) => `${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;

  const visit = (node: ts.Node) => {
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(node.left) &&
      ts.isIdentifier(node.left.expression) &&
      GLOBAL_OBJECTS.has(node.left.expression.text)
    ) {
      violations.push(`${at(node)}: ${node.left.getText()} への代入は vi.stubGlobal にする`);
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'vi' &&
      RESTORED_EACH_TEST.has(node.expression.name.text)
    ) {
      const where = placement(node);
      if (where !== 'ok')
        violations.push(`${at(node)}: ${where} の vi.${node.expression.name.text} は beforeEach へ移す`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);

  return violations;
}

test('テストはグローバルを代入で置き換えず、vi.stubGlobal・vi.spyOn を beforeEach かテストの中で使う', () => {
  expect(listTests().flatMap(findViolations)).toEqual([]);
});
