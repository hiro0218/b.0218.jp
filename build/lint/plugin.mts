import type { RuleTester } from 'oxlint/plugins-dev';

type Rule = Parameters<RuleTester['run']>[1];
type Context = Parameters<NonNullable<Rule['create']>>[0];
type CallExpression = Parameters<NonNullable<ReturnType<NonNullable<Rule['create']>>['CallExpression']>>[0];

/** テストで、ロールと名前の代わりに DOM の検索で要素を探してよい呼び出し。`selectors` は第 1 引数で、文字列はその値、ほかは式のソースで書く */
export type DomQueryAllowance = { file: string; selectors: string[]; reason: string };

const DOM_QUERY = /^(querySelector(All)?|(get|getAll|query|queryAll|find|findAll)ByTestId)$/;

function isAllowance(value: unknown): value is DomQueryAllowance {
  if (typeof value !== 'object' || value === null) return false;
  if (!('file' in value && 'selectors' in value && 'reason' in value)) return false;
  const { file, selectors, reason } = value;
  return (
    typeof file === 'string' &&
    Array.isArray(selectors) &&
    selectors.every((selector) => typeof selector === 'string') &&
    typeof reason === 'string' &&
    reason.trim() !== ''
  );
}

function allowedSelectors(context: Context): Set<string> {
  const [options] = context.options;
  const allow = typeof options === 'object' && options !== null && 'allow' in options ? options.allow : [];
  if (!Array.isArray(allow) || !allow.every(isAllowance)) {
    throw new TypeError(
      'local/prefer-role-query の allow は { file, selectors, reason } の配列で、reason は空にしない',
    );
  }
  return new Set(
    allow.filter(({ file }) => context.filename.endsWith(`/${file}`)).flatMap(({ selectors }) => selectors),
  );
}

function calleeName({ callee }: CallExpression): string | undefined {
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
    return callee.property.name;
  }
  return undefined;
}

function selectorOf(context: Context, { arguments: [first] }: CallExpression): string {
  if (!first) return '';
  if (first.type === 'Literal' && typeof first.value === 'string') return first.value;
  if (first.type === 'TemplateLiteral' && first.expressions.length === 0) return first.quasis[0]?.value.cooked ?? '';
  return context.sourceCode.getText(first);
}

const preferRoleQuery: Rule = {
  meta: {
    type: 'suggestion',
    docs: { description: 'テストの要素を querySelector・ByTestId でなく、ロールと名前で探す' },
    // JSON Schema を書かない。allow の形は isAllowance が型と一緒に確かめるため
    schema: false,
  },
  create(context) {
    const allowed = allowedSelectors(context);
    const used = new Set<string>();

    return {
      CallExpression(node) {
        const name = calleeName(node);
        if (!name || !DOM_QUERY.test(name)) return;
        const selector = selectorOf(context, node);
        if (allowed.has(selector)) {
          used.add(selector);
          return;
        }
        context.report({
          node,
          message: `${name}(${JSON.stringify(selector)}) で探さず、getByRole などのロールと名前で探す。探せない理由があるときは、oxlint.config.mts の DOM_QUERY_ALLOWANCES に理由を付けて足す`,
        });
      },
      'Program:exit'(node) {
        for (const selector of allowed) {
          if (used.has(selector)) continue;
          context.report({
            node,
            message: `DOM_QUERY_ALLOWANCES の ${JSON.stringify(selector)} に当たる呼び出しが無い。oxlint.config.mts から外す`,
          });
        }
      },
    };
  },
};

export default {
  meta: { name: 'local' },
  rules: { 'prefer-role-query': preferRoleQuery },
};
