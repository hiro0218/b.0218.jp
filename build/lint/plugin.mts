import type { RuleTester } from 'oxlint/plugins-dev';

type Rule = Parameters<RuleTester['run']>[1];
type Context = Parameters<NonNullable<Rule['create']>>[0];
type Visitor = ReturnType<NonNullable<Rule['create']>>;
type ReportNode = NonNullable<Parameters<Context['report']>[0]['node']>;
type CallExpression = Parameters<NonNullable<Visitor['CallExpression']>>[0];
type JsxTag = Parameters<NonNullable<Visitor['JSXOpeningElement']>>[0];
type JsxAttribute = Extract<JsxTag['attributes'][number], { type: 'JSXAttribute' }>;
type JsxValue = Extract<JsxAttribute['value'], { type: 'JSXExpressionContainer' }>['expression'];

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

function firstArgumentText(context: Context, { arguments: [first] }: CallExpression): string {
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
        const selector = firstArgumentText(context, node);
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

function jsxAttribute({ attributes }: JsxTag, name: string): JsxAttribute | undefined {
  return attributes.find(
    (attribute): attribute is JsxAttribute => attribute.type === 'JSXAttribute' && attribute.name.name === name,
  );
}

/** 値が `false` と `undefined` のどちらかにしかならない式 */
function neverPrefetchesFully(value: JsxValue): boolean {
  if (value.type === 'ConditionalExpression') {
    return neverPrefetchesFully(value.consequent) && neverPrefetchesFully(value.alternate);
  }
  return (
    (value.type === 'Literal' && value.value === false) || (value.type === 'Identifier' && value.name === 'undefined')
  );
}

function pointsToSamePage(value: JsxAttribute['value'] | undefined): boolean {
  const target = value?.type === 'JSXExpressionContainer' ? value.expression : value;
  if (target?.type === 'Literal') return typeof target.value === 'string' && target.value.startsWith('#');
  return target?.type === 'TemplateLiteral' && target.quasis[0]?.value.raw.startsWith('#') === true;
}

function isNextLink(tag: JsxTag): boolean {
  if (tag.name.type !== 'JSXIdentifier') return false;
  if (tag.name.name === 'Link') return true;
  const as = jsxAttribute(tag, 'as')?.value;
  return tag.name.name === 'IconLink' && as?.type === 'Literal' && as.value === 'link';
}

const linkPrefetch: Rule = {
  meta: {
    type: 'problem',
    docs: { description: 'next/link の prefetch に true を渡さず、同じページの中へのリンクでは false にする' },
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (!isNextLink(node)) return;
        const prefetch = jsxAttribute(node, 'prefetch');

        if (!prefetch) {
          if (!pointsToSamePage(jsxAttribute(node, 'href')?.value)) return;
          context.report({
            node,
            message:
              '# で始まる href には prefetch={false} を付ける。行き先は表示中のページで、同じページのデータを取り直すため',
          });
          return;
        }

        const { value } = prefetch;
        if (value?.type === 'JSXExpressionContainer' && neverPrefetchesFully(value.expression)) return;
        context.report({
          node: prefetch,
          message:
            'prefetch には false か undefined だけを渡す。true は、静的書き出しでは記事の HTML を RSC として抱え、遷移が止まる。先読みするときは prefetch を省き、props で切り替えるときは prefetch={prefetch ? undefined : false} にする',
        });
      },
    };
  },
};

const SITE_CONSTANT = /^(SITE_URL|DOMAIN|AUTHOR_URL)$/;
const HOST = String.raw`[\w-]+(\.[\w-]+)*\.(com|dev|gy|io|jp|me|net|org)`;
const URL_PART = new RegExp(String.raw`^((https?:)?//${HOST}|${HOST}(/|$))`);
// ホストの直後の / まで書いた前方一致は、別のホストに当たらない
const ORIGIN_ONLY = new RegExp(String.raw`^(https?:)?//${HOST}$`);

const noUrlSubstring: Rule = {
  meta: {
    type: 'problem',
    docs: { description: 'URL のホストを文字列の部分一致で判定しない' },
  },
  create(context) {
    return {
      CallExpression(node) {
        const name = calleeName(node);
        if (node.callee.type !== 'MemberExpression' || !name || !/^(includes|indexOf|startsWith)$/.test(name)) return;
        const [target] = node.arguments;
        const matchesOtherHost =
          target?.type === 'Identifier'
            ? SITE_CONSTANT.test(target.name)
            : (name === 'startsWith' ? ORIGIN_ONLY : URL_PART).test(firstArgumentText(context, node));
        if (!matchesOtherHost) return;
        context.report({
          node,
          message: `${name} で URL のホストを判定しない。クエリや別のホスト(example.com.evil.test)にも当たる。URL.parse(url)?.hostname を === で比べ、build で自サイトかを調べるときは rehypeExternalLink の isSiteUrl を使う`,
        });
      },
    };
  },
};

const TAG_PATH_MESSAGE =
  'タグページの URL を手で組み立てない。タグ名をエンコードし忘れると、canonical とサイトマップの URL が食い違う。@/lib/tag/navigation の tagPath・tagPermalink・tagFeedPath・tagFeedPermalink にタグ名とページ番号を渡す';

const tagPath: Rule = {
  meta: {
    type: 'problem',
    docs: { description: 'タグページの URL を /tags/ と値の連結で組み立てない' },
  },
  create(context) {
    return {
      TemplateLiteral(node) {
        const joinsTagName = node.quasis.some(({ tail, value }) => !tail && value.raw.endsWith('/tags/'));
        // `${tagPath(name)}/${page}` のように、作った URL の後ろへパスを足す形
        const extendsTagPath = node.expressions.some((expression, index) => {
          const next = node.quasis[index + 1];
          return (
            expression.type === 'CallExpression' &&
            /^tag(Path|Permalink)$/.test(calleeName(expression) ?? '') &&
            (next?.value.raw.startsWith('/') || (next?.value.raw === '' && !next.tail))
          );
        });
        if (joinsTagName || extendsTagPath) context.report({ node, message: TAG_PATH_MESSAGE });
      },
      BinaryExpression(node) {
        const { left, operator } = node;
        if (operator !== '+' || !/\/tags\/['"`]$/.test(context.sourceCode.getText(left))) return;
        context.report({ node, message: TAG_PATH_MESSAGE });
      },
    };
  },
};

const postNaming: Rule = {
  meta: {
    type: 'suggestion',
    docs: { description: '変数・関数・型の宣言の名前に Article を使わない（allow の名前を除く）' },
    // JSON Schema を書かない。allow の形は create が確かめるため
    schema: false,
  },
  create(context) {
    const [options] = context.options;
    const allow = typeof options === 'object' && options !== null && 'allow' in options ? options.allow : [];
    if (!Array.isArray(allow) || !allow.every((name) => typeof name === 'string')) {
      throw new TypeError('local/post-naming の allow は、名前の文字列の配列にする');
    }
    const allowed = new Set<unknown>(allow);
    const check = (id: ReportNode | null) => {
      if (!id || !('type' in id) || id.type !== 'Identifier' || !('name' in id) || typeof id.name !== 'string') return;
      if (!/article/i.test(id.name) || allowed.has(id.name)) return;
      context.report({
        node: id,
        message: `${id.name}: ブログの記事を指す名前には Post を使う。Article は、HTML の article 要素と、Post と Page に共通の型にだけ使う（docs/architecture/domain-vocabulary.md の「呼び名」）。記事以外を指す名前は、oxlint.config.mts の allow に足す`,
      });
    };
    return {
      VariableDeclarator: (node) => check(node.id),
      FunctionDeclaration: (node) => check(node.id),
      TSTypeAliasDeclaration: (node) => check(node.id),
      TSInterfaceDeclaration: (node) => check(node.id),
    };
  },
};

export default {
  meta: { name: 'local' },
  rules: {
    'link-prefetch': linkPrefetch,
    'no-url-substring': noUrlSubstring,
    'post-naming': postNaming,
    'prefer-role-query': preferRoleQuery,
    'tag-path': tagPath,
  },
};
