import { defineConfig } from 'oxlint';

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
  message: 'Web フォントは読み込みません（docs/design-system/typography.md）',
};
// 採らないと決めた API（docs/components/dynamic-element.md）
const REJECTED_APIS: Array<RestrictedPath> = [
  { name: 'react-aria', message: 'React Aria の hook は個別パッケージ @react-aria/* から import してください' },
  { name: 'react-aria-components', message: 'react-aria-components は採りません。初期 JS の予算があるためです' },
  {
    name: 'react',
    importNames: ['useImperativeHandle'],
    message: 'useImperativeHandle は使いません。親が hook を持つか、Provider と use<名前>() で公開してください',
  },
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

const APP_PATTERNS = [DIST_LOADER, layer('App', 'Page'), STYLED_SYSTEM];
const UI_PATTERNS = [
  {
    group: ['@/components/UI/*/*', '@/components/UI/*/**', '!@/components/UI/Layout/*'],
    message: 'UI module の内部ファイルを直接 import しないでください。公開入口を経由してください',
  },
  DIST_LOADER,
  layer('UI', 'App'),
  layer('UI', 'Page'),
  layer('UI', 'Functional'),
  STYLED_SYSTEM,
];

// src の no-restricted-imports はこの関数で組み立て、BARREL と BUILD を個別の override に書かない。
// 同じ rule の options は後ろの override が丸ごと置き換えるため、書き忘れた層では barrel import や build の import が通る
function srcRestrictedImports({
  paths = [],
  patterns,
  build = BUILD,
  allowLegacyDialog = false,
}: {
  paths?: Array<RestrictedPath>;
  patterns: Array<RestrictedPattern>;
  build?: RestrictedPattern;
  allowLegacyDialog?: boolean;
}) {
  return [
    'error',
    {
      paths: [...REJECTED_APIS, ...(allowLegacyDialog ? [] : LEGACY_DIALOG_APIS), ...paths],
      patterns: [BARREL, NEXT_FONT, ...patterns, build],
    },
  ] as const;
}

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
    // browserslist の下限が対応していない属性（docs/components/dynamic-element.md）
    'react/forbid-dom-props': [
      'error',
      {
        forbid: [
          { propName: 'closedby', message: '<dialog> の closedby は browserslist の下限が対応するまで使いません' },
          { propName: 'interestfor', message: 'interestfor は browserslist の下限が対応するまで使いません' },
        ],
      },
    ],
  },
  overrides: [
    // plugins を ['vitest'] だけにしない。vitest の correctness の規則まで有効になり、既存のテストが落ちるため(oxlint 1.95.0)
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
      files: ['src/app/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({ patterns: [DIST_LOADER] }),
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
        'no-restricted-imports': srcRestrictedImports({ patterns: [] }),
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
          patterns: [DIST_LOADER],
        }),
      },
    },
    {
      files: ['src/components/App/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({ patterns: APP_PATTERNS }),
      },
    },
    {
      files: ['src/components/UI/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({ patterns: UI_PATTERNS }),
      },
    },
    // 既存のモーダル 2 つだけ useDialog と FocusScope を許す。ネイティブの <dialog> だけへ移したら、この 2 つの override を消す
    {
      files: ['src/components/App/Search/SearchDialog.tsx'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({ patterns: APP_PATTERNS, allowLegacyDialog: true }),
      },
    },
    {
      files: ['src/components/UI/ZoomImage/Dialog.tsx'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({ patterns: UI_PATTERNS, allowLegacyDialog: true }),
      },
    },
    {
      files: ['src/components/Functional/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({
          patterns: [
            DIST_LOADER,
            layer('Functional', 'App'),
            layer('Functional', 'Page'),
            layer('Functional', 'UI'),
            STYLED_SYSTEM,
          ],
        }),
      },
    },
    // ~/build をすべては禁止しない。HTMLParser.integration.test.tsx が、変換器とそのキャッシュ（build の公開ファイル 2 つ）を import するため。内部の markdownToHtmlString/ の下は禁止のままにする
    {
      files: ['src/components/Page/_shared/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({
          patterns: [
            DIST_LOADER,
            layer('Page/_shared', 'App'),
            ...['Archive', 'Home', 'NotFound', 'Post', 'Single'].map((page) =>
              layer('Page/_shared', `Page/${page}`, 'Page/_shared層から個別Page層への依存は禁止されています'),
            ),
            STYLED_SYSTEM,
          ],
          build: {
            ...BUILD,
            group: ['~/build/**', '!~/build/article/markdownToHtmlString', '!~/build/article/linkPreviewCache'],
          },
        }),
      },
    },
    {
      files: [
        'src/components/Page/Archive/**/*.{ts,tsx}',
        'src/components/Page/Home/**/*.{ts,tsx}',
        'src/components/Page/NotFound/**/*.{ts,tsx}',
        'src/components/Page/Post/**/*.{ts,tsx}',
        'src/components/Page/Single/**/*.{ts,tsx}',
      ],
      rules: {
        'no-restricted-imports': srcRestrictedImports({
          patterns: [DIST_LOADER, layer('Page', 'App'), STYLED_SYSTEM],
        }),
      },
    },
    {
      files: ['src/lib/**/*.{ts,tsx}'],
      excludeFiles: ['src/lib/source/**'],
      rules: {
        'no-restricted-imports': srcRestrictedImports({ patterns: [] }),
      },
    },
    // build が import してよい src を、個別の禁止の一覧にしない。@/** をすべて禁止し、共有の契約だけを除く。個別の禁止では、src に足したモジュールを build が import しても落ちない
    {
      files: ['build/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': [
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
                ],
                message:
                  'build が import してよい src は、build と runtime が共有する契約(constants・types・embeddedContent・tag/key・search)だけです。Source は dist を静的に import し、config は import した時点で環境変数を読む(build が loadEnvConfig を呼ぶより先に値が決まる)ため',
              },
              {
                group: ['~/dist/**'],
                message: 'dist は ~/build/shared/dist の readDist・writeDist で読み書きしてください',
              },
            ],
          },
        ],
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
        'playwright/no-useless-await': 'error',
      },
    },
  ],
});
