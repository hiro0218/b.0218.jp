import { defineConfig } from 'oxlint';
import type { DomQueryAllowance } from './build/lint/plugin.mts';

type RestrictedPattern = { group: Array<string>; message: string };
type RestrictedPath = { name: string; importNames?: Array<string>; message: string };

const BARREL = {
  group: ['**/index', '**/index.*'],
  message: 'index/barrel import は禁止です。公開ファイルを直接 import してください',
};
const BUILD = {
  group: ['~/build/**'],
  message: 'src から build を import しないでください。build はビルド時だけに動くコードです',
};
const DIST_LOADER = {
  group: ['@/lib/distLoader/*', '@/lib/distLoader/**'],
  message: 'distLoader は src/lib/ 内からのみ import 可能です。Source または派生データの公開関数を経由してください',
};
const STYLED_SYSTEM = {
  group: ['~/styled-system/*', '~/styled-system/**'],
  message: '@/ui/styled 経由で import してください',
};

const NEXT_FONT = {
  group: ['next/font', 'next/font/*'],
  message: 'Web フォントは読み込みません。端末にある書体を使い、書体はトークン（--fonts-*）から選びます',
};
const ICON_BARREL =
  'アイコンは個別の入口 @phosphor-icons/react/dist/{csr,ssr}/<名前> から import してください。全アイコンを読み込むと、テストが遅くなるためです';
// 採らないと決めた API。理由は各 message に書く
const REJECTED_APIS: Array<RestrictedPath> = [
  { name: 'react-aria', message: 'React Aria の hook は個別パッケージ @react-aria/* から import してください' },
  { name: 'react-aria-components', message: 'react-aria-components は採りません。初期 JS の予算があるためです' },
  {
    name: 'react',
    importNames: ['useImperativeHandle'],
    message: 'useImperativeHandle は使いません。親が hook を持つか、Provider と use<名前>() で公開してください',
  },
  { name: '@phosphor-icons/react', message: ICON_BARREL },
  { name: '@phosphor-icons/react/ssr', message: ICON_BARREL },
  { name: '@phosphor-icons/react/dist/ssr', message: ICON_BARREL },
];
const LEGACY_DIALOG_APIS: Array<RestrictedPath> = [
  {
    name: '@react-aria/dialog',
    importNames: ['useDialog'],
    message: '新規のモーダルは <dialog> と showModal() だけで作ってください',
  },
  {
    name: '@react-aria/focus',
    importNames: ['FocusScope'],
    message: '新規のモーダルは <dialog> と showModal() だけで作ってください',
  },
];

function layer(
  from: string,
  to: string,
  message = `${from}層から${to}層への依存は禁止されています`,
): RestrictedPattern {
  return { group: [`@/components/${to}/*`, `@/components/${to}/**`], message };
}

// Layout と Avatar は並列 primitive 群（配置型 C）で、ディレクトリの中のファイルが公開入口になる。配置型 C を足したら、ここにも足す
const UI_INTERNAL = {
  group: ['@/components/UI/*/*', '@/components/UI/*/**', '!@/components/UI/Layout/*', '!@/components/UI/Avatar/*'],
  message: 'UI module の内部ファイルを直接 import しないでください。公開入口を経由してください',
};

// Search は App の中の Feature Module で、外から使う入口は Provider と Trigger の 2 つ。App/Search の中の override だけが omit する
const SEARCH_INTERNAL = {
  group: [
    '@/components/App/Search/*',
    '@/components/App/Search/**',
    '!@/components/App/Search/SearchProvider',
    '!@/components/App/Search/SearchTrigger',
  ],
  message:
    'App/Search の内部ファイルを直接 import しないでください。SearchProvider か SearchTrigger を経由してください',
};

const DOMAIN_VALUES = {
  group: [
    '@/lib/source/*',
    '@/lib/source/**',
    '@/lib/post/*',
    '@/lib/post/**',
    '@/lib/tag/*',
    '@/lib/tag/**',
    '@/constants',
  ],
  message: 'UI と src/hooks でドメインの値を読まないでください。読み込み済みの値を props か引数で受けてください',
};

const APP_PATTERNS = [layer('App', 'Page')];
const SEARCH_IMPORTS = { patterns: APP_PATTERNS, omit: [SEARCH_INTERNAL] };
// UI は props で入力を受け、data loading・URL 状態・ドメインの値を自分で読まない。どのページからも同じに使える表示と操作の部品に保つため
const UI_PATTERNS = [layer('UI', 'App'), layer('UI', 'Page'), layer('UI', 'Functional'), DOMAIN_VALUES];
const UI_PATHS: Array<RestrictedPath> = [
  {
    name: 'next/navigation',
    importNames: ['useSearchParams', 'usePathname', 'useRouter'],
    message: 'UI で URL の状態を読まないでください。値を props で受けてください',
  },
];
const UI_IMPORTS = { paths: UI_PATHS, patterns: UI_PATTERNS };

const PAGES = ['Archive', 'Home', 'NotFound', 'Post', 'Single'];

const RUNTIME_FETCH =
  '実行時に fetch しないでください。データはビルド時に読み込み、取得の失敗をビルドで検出します。ビルド時に取得するとビルドの成果が動的になるデータだけを、oxlint.config.mts の excludeFiles に足します';

// React Compiler が部品の中と custom hook の中を memo 化する。コンパイラが最適化しない関数（render 中に ref.current を読み書きするなど）の中で要るときだけ、理由を書いて抑制する
const MANUAL_MEMO: RestrictedPath = {
  name: 'react',
  importNames: ['useCallback', 'useMemo'],
  message: 'useCallback・useMemo を手で書かないでください。React Compiler が memo 化します',
};

const SRC_PATHS = [...REJECTED_APIS, ...LEGACY_DIALOG_APIS, MANUAL_MEMO];
const SRC_PATTERNS = [BARREL, NEXT_FONT, DIST_LOADER, STYLED_SYSTEM, UI_INTERNAL, SEARCH_INTERNAL];

// src の no-restricted-imports はこの関数で組み立て、共通の禁止を個別の override に書かない。
// 同じ rule の options は後ろの override が丸ごと置き換えるため、書き忘れた層では禁止が抜ける。外すときは omit に書く
function srcRestrictedImports({
  paths = [],
  patterns = [],
  build = BUILD,
  omit = [],
}: {
  paths?: Array<RestrictedPath>;
  patterns?: Array<RestrictedPattern>;
  build?: RestrictedPattern;
  omit?: Array<RestrictedPath | RestrictedPattern>;
}): ['error', { paths: RestrictedPath[]; patterns: RestrictedPattern[] }] {
  const kept = (rule: RestrictedPath | RestrictedPattern) => !omit.includes(rule);
  return [
    'error',
    {
      paths: [...SRC_PATHS.filter(kept), ...paths],
      patterns: [...SRC_PATTERNS.filter(kept), ...patterns, build],
    },
  ];
}

/** build の no-restricted-imports。`allowed` は、共有の契約のほかに import を許す src */
function buildRestrictedImports(allowed: string[] = []): ['error', { patterns: RestrictedPattern[] }] {
  return [
    'error',
    {
      patterns: [
        BARREL,
        {
          group: [
            '@/**',
            '!@/constants',
            '!@/types/*',
            '!@/lib/domain/embeddedContent',
            '!@/lib/tag/key',
            '!@/lib/search',
            '!@/lib/utils/isObject',
            ...allowed.map((specifier) => `!${specifier}`),
          ],
          message:
            'build が import してよい src は、build と runtime が共有する契約(constants・types・embeddedContent・tag/key・search・isObject)だけです。Source は dist を静的に import し、config は import した時点で環境変数を読む(build が loadEnvConfig を呼ぶより先に値が決まる)ため',
        },
        {
          group: ['~/dist/**'],
          message: 'dist は ~/build/shared/dist の readDist・writeDist で読み書きしてください',
        },
      ],
    },
  ];
}

// テストで querySelector・ByTestId を使ってよい呼び出し。ロールと名前で同じ強さに確かめられないものだけを、理由と一緒に足す。要素はロールと名前で探し、利用者と同じ操作で確かめるため
const NO_ROLE =
  'ロールを持たない要素（script・link・pre、名前の無い section・span、article の中の header、aria-current を付けた span）で、ロールと名前で探せない';
const MARKUP_CONTRACT =
  'CSS・microformats・外部の script（AdSense、publisher.js、目次の生成）が選ぶ class・属性の約束を照合する。ロールと名前は、この約束を確かめない';
const ARIA_HIDDEN = 'aria-hidden で支援技術から隠した装飾で、ロールと名前で探せない';

/** 記事（Post）だけを指さないので、名前に Article を使ってよい宣言 */
const POST_NAMING_ALLOWANCES = [
  // Post と Page に共通の型
  'Article',
  // HTML の article 要素と、それを指す変数・スタイル
  'PostArticle',
  'article',
  'articleRef',
  'articleStyle',
  // 記事のリポジトリ（_article）の画像のパス。Page の画像も含む
  'resolveArticleImagePath',
  // Google Analytics の集計は、固定ページの URL も含む
  'getPopularArticles',
];

const DOM_QUERY_ALLOWANCES: Array<DomQueryAllowance> = [
  {
    file: 'src/components/Functional/StructuredData.test.tsx',
    selectors: ['script[type="application/ld+json"]'],
    reason: NO_ROLE,
  },
  {
    file: 'src/components/Page/_shared/HTMLParser.test.tsx',
    selectors: ['pre'],
    reason: NO_ROLE,
  },
  {
    file: 'src/components/Page/_shared/HTMLParser.test.tsx',
    selectors: ['script.gfm-alert', '.gfm-alert', 'script.link-preview', '.link-preview'],
    reason: MARKUP_CONTRACT,
  },
  { file: 'src/components/Page/Archive/Pagination.test.tsx', selectors: ['[aria-current="page"]'], reason: NO_ROLE },
  {
    file: 'src/components/Page/Archive/Pagination.test.tsx',
    selectors: ['li[data-paginate="page"], li[data-paginate="ellipsis"]'],
    reason: MARKUP_CONTRACT,
  },
  { file: 'src/components/Page/Post/Content.test.tsx', selectors: ['script'], reason: NO_ROLE },
  {
    file: 'src/components/Page/Post/Content.test.tsx',
    selectors: ['section.e-content', '.post-content h2'],
    reason: MARKUP_CONTRACT,
  },
  {
    file: 'src/components/Page/Post/Content/PostAd.test.tsx',
    selectors: ['ins.adsbygoogle'],
    reason: MARKUP_CONTRACT,
  },
  { file: 'src/components/Page/Post/Header.test.tsx', selectors: ['header'], reason: NO_ROLE },
  { file: 'src/components/Page/Post/Mokuji.test.tsx', selectors: ['[data-mokuji-list]'], reason: MARKUP_CONTRACT },
  { file: 'src/components/Page/Post/PostArticle.test.tsx', selectors: ['[aria-hidden="true"]'], reason: ARIA_HIDDEN },
  {
    file: 'src/components/Page/Post/Share.test.tsx',
    selectors: ['[google-add-preferred-source-btn]'],
    reason: MARKUP_CONTRACT,
  },
  {
    file: 'src/components/Page/Single/Template.test.tsx',
    selectors: ['script[type="application/ld+json"]'],
    reason: NO_ROLE,
  },
  { file: 'src/components/UI/CodeBlock.test.tsx', selectors: ['pre'], reason: NO_ROLE },
  {
    file: 'src/components/UI/CopyFeedbackIcon.test.tsx',
    selectors: ['[data-active-icon]', '[data-icon="primary"] [data-testid="idle-icon"]', '[data-icon="secondary"]'],
    reason: MARKUP_CONTRACT,
  },
  {
    file: 'src/components/UI/IconSwap.test.tsx',
    selectors: ['[data-active-icon="primary"]', '[data-icon="primary"]', '[data-icon="secondary"]'],
    reason: MARKUP_CONTRACT,
  },
  {
    file: 'src/components/UI/LinkPreview.test.tsx',
    selectors: ['.p-link-preview-thumbnail'],
    reason: MARKUP_CONTRACT,
  },
];

export default defineConfig({
  plugins: ['typescript', 'unicorn', 'oxc', 'import', 'react', 'jsx-a11y', 'nextjs'],
  categories: { correctness: 'error' },
  options: {
    reportUnusedDisableDirectives: 'error',
    typeAware: true, // type-aware linting の型情報は tsrs から得る
    typeCheck: true, // 型エラーも oxlint の結果として出す
  },
  ignorePatterns: ['_article', '.github/scripts', 'public/**', '**/*.config.js'],
  rules: {
    'no-unused-vars': ['error', { ignoreRestSiblings: true }],
    'oxc/no-barrel-file': ['error', { threshold: 0 }],
    'typescript/no-explicit-any': 'error',
    'typescript/ban-ts-comment': 'error',
    'typescript/consistent-type-imports': ['error', { disallowTypeAnnotations: false }],
    'react/exhaustive-deps': 'error',
    'react/no-array-index-key': 'error',
    'react/no-unstable-nested-components': 'error',
    'no-else-return': 'error',
    'no-useless-return': 'error',
    'no-warning-comments': 'error',
    'jsx-a11y/no-noninteractive-tabindex': 'error',
    'nextjs/no-img-element': 'off',
    'nextjs/no-assign-module-variable': 'off',
    'jsx-a11y/prefer-tag-over-role': 'off',
    'jsx-a11y/no-noninteractive-element-interactions': 'off',
    'jsx-a11y/control-has-associated-label': 'off',
    'unicorn/no-useless-spread': 'off',
    'typescript/array-type': ['error', { default: 'array' }],
    'typescript/consistent-type-exports': 'error',
    // 判別可能 union の分岐を網羅させる。default で握りつぶすと、種類を足したときに処理漏れが型に現れない
    'typescript/switch-exhaustiveness-check': 'error',
    'typescript/no-non-null-assertion': 'error',
    'max-depth': ['error', 3],
    'no-lonely-if': 'error',
    // console.error・console.warn は残す。src にはブラウザでの失敗を知らせる手段がほかに無い
    'no-console': ['error', { allow: ['error', 'warn'] }],
    // browserslist の下限が対応していない属性。未対応のブラウザでは無視され、同じ操作を完了できなくなるため
    'react/forbid-dom-props': [
      'error',
      {
        forbid: [
          { propName: 'closedby', message: '<dialog> の closedby は browserslist の下限が対応するまで使いません' },
          { propName: 'interestfor', message: 'interestfor は browserslist の下限が対応するまで使いません' },
          {
            propName: 'popover',
            disallowedValues: ['hint'],
            message: 'popover="hint" は browserslist の下限が対応するまで使いません',
          },
        ],
      },
    ],
  },
  overrides: [
    // テストと stories には当てない。期待値の列挙で分岐が増えるため。build/lint は設定を検証する型ガードで、分岐の数が検証項目の数になるため除く
    {
      files: ['src/**/*.{ts,tsx}', 'build/**/*.{ts,tsx,mts}', 'scripts/**/*.ts'],
      excludeFiles: ['**/*.test.{ts,tsx}', '**/*.stories.{ts,tsx}', 'build/lint/**'],
      rules: {
        complexity: ['error', { max: 8 }],
        'no-nested-ternary': 'error',
      },
    },
    // plugins を ['vitest'] だけにしない。vitest の correctness の規則まで有効になり、既存のテストが落ちるため
    {
      files: ['**/*.test.{ts,tsx}'],
      plugins: ['typescript', 'unicorn', 'oxc', 'import', 'react', 'jsx-a11y', 'nextjs', 'vitest'],
      rules: {
        'vitest/expect-expect': 'error',
        'vitest/no-conditional-expect': 'error',
        'vitest/no-disabled-tests': 'error',
        'vitest/no-focused-tests': 'error',
      },
    },
    {
      files: ['src/components/**/*.{ts,tsx}'],
      excludeFiles: ['src/components/**/*.stories.{ts,tsx}'],
      rules: {
        'import/no-default-export': 'error',
      },
    },
    {
      files: ['src/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({}),
      },
    },
    // styled-system を直接 import してよいのは、@/ui/styled の経由点だけ
    {
      files: ['src/ui/styled.ts'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({ omit: [STYLED_SYSTEM] }),
      },
    },
    // この override を src/**/*.{ts,tsx} の override より前へ動かさない。後ろが options を置き換え、css・styled の禁止が効かなくなる
    {
      files: ['src/app/**/page.tsx', 'src/app/**/_lib/*Page.tsx'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({
          paths: [
            {
              name: '@/ui/styled',
              importNames: ['css', 'styled'],
              message:
                'page.tsx にスタイルを定義しないでください。src/components/Page/ の対応する場所に定義して import してください',
            },
          ],
        }),
      },
    },
    {
      files: ['src/components/App/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({ patterns: APP_PATTERNS }),
      },
    },
    // Header.test.tsx も含める。最初のテストの前に検索ダイアログを import() で読み込むため
    {
      files: ['src/components/App/Search/**/*.{ts,tsx}', 'src/components/App/Header.test.tsx'],
      rules: {
        'no-restricted-imports': srcRestrictedImports(SEARCH_IMPORTS),
      },
    },
    // src/hooks でドメインの値を読まない。ドメインに依存する部品や型の import は、この禁止では検査しない
    {
      files: ['src/hooks/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({ patterns: [DOMAIN_VALUES] }),
      },
    },
    {
      files: ['src/components/UI/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports(UI_IMPORTS),
      },
    },
    // layout primitive は配置だけを受け持ち、ドメインの型と処理を持たない。意味を持つ UI は primitive の組み合わせで作るため
    {
      files: ['src/components/UI/Layout/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({
          paths: UI_PATHS,
          patterns: [
            ...UI_PATTERNS,
            {
              group: ['@/lib/**', '@/types/**'],
              message: 'layout primitive にドメインの型と処理を持たせないでください',
            },
          ],
        }),
      },
    },
    // 既存のモーダル 2 つだけ useDialog と FocusScope を許す。ネイティブの <dialog> だけへ移したら、この 2 つの override を消す
    {
      files: ['src/components/App/Search/SearchDialog.tsx'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({
          ...SEARCH_IMPORTS,
          omit: [...SEARCH_IMPORTS.omit, ...LEGACY_DIALOG_APIS],
        }),
      },
    },
    {
      files: ['src/components/UI/ZoomImage/Dialog.tsx'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({ ...UI_IMPORTS, omit: LEGACY_DIALOG_APIS }),
      },
    },
    {
      files: ['src/components/Functional/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({
          patterns: [layer('Functional', 'App'), layer('Functional', 'Page'), layer('Functional', 'UI')],
        }),
      },
    },
    // ~/build をすべては禁止しない。HTMLParser.integration.test.tsx が、変換器とそのキャッシュ（build の公開ファイル 2 つ）を import するため。内部の markdownToHtmlString/ の下は禁止のままにする
    {
      files: ['src/components/Page/_shared/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({
          patterns: [
            layer('Page/_shared', 'App'),
            ...PAGES.map((page) =>
              layer('Page/_shared', `Page/${page}`, 'Page/_shared層から個別Page層への依存は禁止されています'),
            ),
          ],
          build: {
            ...BUILD,
            group: ['~/build/**', '!~/build/article/markdownToHtmlString', '!~/build/article/linkPreviewCache'],
          },
        }),
      },
    },
    // ページ種別に閉じた部品は、そのページの中に置く。2 つ以上のページで使う部品は Page/_shared に置き、どのページの部品かを置き場所で分かるようにする
    ...PAGES.map((page) => ({
      files: [`src/components/Page/${page}/**/*.{ts,tsx}`],
      rules: {
        'no-restricted-imports': srcRestrictedImports({
          patterns: [
            layer('Page', 'App'),
            ...PAGES.filter((other) => other !== page).map((other) =>
              layer(
                `Page/${page}`,
                `Page/${other}`,
                `Page/${page} から Page/${other} を import しないでください。複数のページで使う部品は Page/_shared に置きます`,
              ),
            ),
          ],
        }),
      },
    })),
    // 実行時に取得するのは、ビルド時に取得するとビルドの成果が動的になるデータ（Likes.tsx の Webmention のいいね）だけ。ほかのデータはビルド時に読み込み、取得の失敗をビルドで検出する
    {
      files: ['src/**/*.{ts,tsx}'],
      excludeFiles: ['src/components/Page/Post/Likes.tsx', 'src/**/*.test.{ts,tsx}', 'src/**/*.stories.{ts,tsx}'],
      rules: {
        'no-restricted-globals': ['error', { name: 'fetch', message: RUNTIME_FETCH }],
        'no-restricted-properties': [
          'error',
          ...['window', 'globalThis', 'self'].map((object) => ({ object, property: 'fetch', message: RUNTIME_FETCH })),
        ],
      },
    },
    // distLoader を使ってよいのは src/lib（Source と派生データ）だけ
    {
      files: ['src/lib/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({ omit: [DIST_LOADER] }),
      },
    },
    // build が import してよい src を、個別の禁止の一覧にしない。@/** をすべて禁止し、共有の契約だけを除く。個別の禁止では、src に足したモジュールを build が import しても落ちない
    {
      files: ['build/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': buildRestrictedImports(),
      },
    },
    // トークンの実際の値で、文字色のコントラストと Stylelint の z-index の許可を確かめる。トークンは dist も環境変数も読まない
    {
      files: ['build/shared/designTokens.test.ts'],
      rules: {
        'no-restricted-imports': buildRestrictedImports(['@/ui/styled/theme/tokens/*']),
      },
    },
    // build は console を直接呼ばず、logger を通す。出力の書式を 1 か所で決めるため
    {
      files: ['build/**/*.{ts,tsx}'],
      rules: {
        'no-console': 'error',
      },
    },
    {
      files: ['build/shared/logger.ts'],
      rules: {
        'no-console': 'off',
      },
    },
    // JSON・外部 API・HTML の解析結果を型アサーションで決めつけない。unknown で受けて型ガードを通す
    {
      files: ['build/**/*.{ts,tsx}', 'src/lib/**/*.{ts,tsx}', 'src/components/Page/_shared/HTMLParser.tsx'],
      excludeFiles: ['**/*.test.{ts,tsx}'],
      rules: {
        'typescript/no-unsafe-type-assertion': 'error',
      },
    },
    {
      files: ['src/**/*.{ts,tsx}', 'build/**/*.{ts,tsx}'],
      excludeFiles: ['**/*.test.{ts,tsx}'],
      jsPlugins: ['./build/lint/plugin.mts'],
      rules: {
        'local/link-prefetch': 'error',
        'local/no-url-substring': 'error',
        'local/post-naming': ['error', { allow: POST_NAMING_ALLOWANCES }],
      },
    },
    {
      files: ['src/**/*.{ts,tsx}', 'build/**/*.{ts,tsx}'],
      excludeFiles: ['**/*.test.{ts,tsx}', 'src/lib/tag/navigation.ts'],
      jsPlugins: ['./build/lint/plugin.mts'],
      rules: {
        'local/tag-path': 'error',
      },
    },
    // eslint-plugin-testing-library を jsPlugins で読まない。未導入で、依存が増えるため
    {
      files: ['**/*.test.{ts,tsx}', 'tests/**/*.{ts,tsx}'],
      jsPlugins: ['./build/lint/plugin.mts'],
      rules: {
        'local/prefer-role-query': ['error', { allow: DOM_QUERY_ALLOWANCES }],
      },
    },
    // oxlint の組み込みプラグインに Playwright 用のものが無いため、ESLint 用の eslint-plugin-playwright を jsPlugins（alpha）で読む
    {
      files: ['tests/**/*.{ts,tsx}'],
      jsPlugins: ['eslint-plugin-playwright'],
      rules: {
        'playwright/missing-playwright-await': 'error',
        'playwright/no-force-option': 'error',
        'playwright/no-networkidle': 'error',
        'playwright/no-page-pause': 'error',
        'playwright/no-wait-for-navigation': 'error',
        'playwright/no-wait-for-timeout': 'error',
        'playwright/no-element-handle': 'error',
        'playwright/no-eval': 'error',
        'playwright/no-wait-for-selector': 'error',
        'playwright/no-skipped-test': 'error',
        'playwright/no-useless-await': 'error',
        // ほかの override の no-restricted-properties は tests/** に当たらないので、options は置き換わらない
        'no-restricted-properties': [
          'error',
          {
            property: 'toPass',
            message:
              'expect(...).toPass() でやり直さないでください。hydration の直後の 1 回目が効かない退行を、やり直しの 2 回目で通して隠すため',
          },
        ],
      },
    },
  ],
});
