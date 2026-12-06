// @vitest-environment node
import ts from 'typescript';
import { lineOf, listFiles, parseSource } from './repoFiles';

const GLOBAL_OBJECTS = new Set(['window', 'globalThis', 'global', 'self']);
// vitest.config.mts の restoreMocks・unstubGlobals が各テストの前に戻すもの
const RESTORED_EACH_TEST = new Set(['stubGlobal', 'spyOn']);

function listTests(): string[] {
  return listFiles(['*.test.ts', '*.test.tsx']).filter((file) => !file.startsWith('.claude/'));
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

function findViolations(file: string): string[] {
  const source = parseSource(file, ts.ScriptKind.TSX);
  const violations: string[] = [];
  const at = (node: ts.Node) => `${file}:${lineOf(source, node.getStart())}`;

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
