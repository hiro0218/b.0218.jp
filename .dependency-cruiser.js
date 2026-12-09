/** @type {import('dependency-cruiser').IConfiguration} */

// src/lib/ 配下のドメイン間で許可する依存方向。新しいドメインディレクトリを追加する場合はここに1行足せば
// lib-no-technical-to-domain / lib-hierarchy-* ルールへ自動反映される(手動での7箇所同期を避けるため)。
const LIB_ALLOWED_DEPS = {
  source: [],
  tag: ['source'],
  post: ['source'],
  domain: ['source', 'tag'],
  feed: ['source', 'domain'],
  page: [],
};
const LIB_DOMAINS = Object.keys(LIB_ALLOWED_DEPS);

module.exports = {
  forbidden: [
    /* rules from the 'recommended' preset: */
    {
      name: 'no-circular',
      severity: 'warn',
      comment:
        'この依存関係は循環関係になっています。解決策を再評価することが推奨されます（例えば、依存関係の反転を使用する、モジュールが一つの責任だけを持つようにする等）。',
      // Panda CSS が生成する styled-system の型どうしの循環は、直せないので数えない
      from: { pathNot: '^styled-system/' },
      to: {
        circular: true,
      },
    },
    {
      name: 'functional-not-depend-on-other-categories',
      comment: 'Functional は非可視の機能層です。App/Page/UI への依存は責務逆転を生むため禁止します。',
      severity: 'error',
      from: {
        path: '^src/components/Functional',
      },
      to: {
        path: '^src/components/(App|Page|UI)',
      },
    },
    {
      name: 'page-not-depend-on-app',
      comment: 'Page はアプリ全体の枠（App）に依存しません。逆方向（App→Page）も循環の温床となるため禁止推奨です。',
      severity: 'error',
      from: {
        path: '^src/components/Page',
      },
      to: {
        path: '^src/components/App',
      },
    },
    {
      name: 'app-not-depend-on-page',
      comment: 'App はグローバルレイアウト層のため、Page（機能ページ）に依存しません。',
      severity: 'error',
      from: {
        path: '^src/components/App',
      },
      to: {
        path: '^src/components/Page',
      },
    },
    {
      name: 'ui-not-depend-on-other-categories',
      comment:
        'UI コンポーネントは他カテゴリ（App/Page/Functional）に依存しない設計です。依存が必要な場合は責務の見直しや配置（UI 配下への移動等）を検討してください。',
      severity: 'error',
      from: {
        path: '^src/components/UI',
      },
      to: {
        path: '^src/components/(App|Page|Functional)',
      },
    },
    {
      name: 'lib-no-technical-to-domain',
      comment: `lib の技術的関心(browser/config/distLoader/utils)はドメイン(${LIB_DOMAINS.join('/')})に依存しません。汎用層へのドメイン混入を防ぎます。`,
      severity: 'error',
      from: {
        path: '^src/lib/(browser|config|distLoader|utils)/',
      },
      to: {
        path: `^src/lib/(${LIB_DOMAINS.join('|')})/`,
      },
    },
    ...LIB_DOMAINS.map((domain) => {
      const allowed = LIB_ALLOWED_DEPS[domain];
      const forbiddenDomains = LIB_DOMAINS.filter((other) => other !== domain && !allowed.includes(other));
      return {
        name: `lib-hierarchy-${domain}`,
        comment:
          allowed.length > 0
            ? `lib/${domain} が依存してよいドメインは ${allowed.join(' と ')} のみです。`
            : `lib/${domain} は他のドメインに依存しません。`,
        severity: 'error',
        from: {
          path: `^src/lib/${domain}/`,
        },
        to: {
          path: `^src/lib/(${forbiddenDomains.join('|')})/`,
        },
      };
    }),
    {
      name: 'build-stage-not-depend-on-other-stage',
      comment:
        'build の各段（build/<段>/）は、ほかの段を import しません。各段は build:article が dist/ に書いた出力だけを読み、prebuild.sh が段どうしを並列に動かすためです。段をまたいで使うコードは build/shared に置きます。',
      severity: 'error',
      from: {
        path: '^build/([^/]+)/',
      },
      to: {
        path: '^build/[^/]+/',
        pathNot: ['^build/shared/', '^build/$1/'],
      },
    },
    {
      name: 'no-orphans',
      comment:
        'このモジュールは孤立しており、恐らくもはや使用されていない可能性があります。使用するか削除するか、あるいは依存関係の設定でこのモジュールに対する例外を追加してください。このルールはデフォルトでは、いくつかの特定のファイル（例：.eslintrc.jsやtsconfig.json）には適用されません。',
      severity: 'info',
      from: {
        orphan: true,
        pathNot: [
          '(^|/)[.][^/]+[.](js|cjs|mjs|ts|json)$', // dot files
          '[.]d[.]ts$', // TypeScript declaration files
          '(^|/)tsconfig[.]json$', // TypeScript config
          '(^|/)(babel|webpack|next|stylelint)[.]config[.](js|cjs|mjs|ts|json)$', // other configs
          '^src/app', // Next.js App Router
          // panda.config.mts が import する6ファイル。解析対象 src 外からの参照のため orphan 判定される。
          // vars.ts 以外は自身も何かを import しており偶然 orphan を免れているだけなので、まとめて明示する。
          '^src/ui/styled/global/css/data\\.ts$',
          '^src/ui/styled/global/css/shiki\\.ts$',
          '^src/ui/styled/global/vars\\.ts$',
          '^src/ui/styled/theme/keyframes\\.ts$',
          '^src/ui/styled/theme/semanticTokens\\.ts$',
          '^src/ui/styled/theme/tokens\\.ts$',
        ],
      },
      to: {},
    },
    {
      name: 'no-deprecated-core',
      comment:
        'このモジュールは非推奨のNodeのコアモジュールに依存しています。代替案が存在するはずですので、それを探してください。Nodeは軽々しく非推奨にしないので、注意が必要です。',
      severity: 'warn',
      from: {},
      to: {
        dependencyTypes: ['core'],
        path: [
          '^(v8/tools/codemap)$',
          '^(v8/tools/consarray)$',
          '^(v8/tools/csvparser)$',
          '^(v8/tools/logreader)$',
          '^(v8/tools/profile_view)$',
          '^(v8/tools/profile)$',
          '^(v8/tools/SourceMap)$',
          '^(v8/tools/splaytree)$',
          '^(v8/tools/tickprocessor-driver)$',
          '^(v8/tools/tickprocessor)$',
          '^(node-inspect/lib/_inspect)$',
          '^(node-inspect/lib/internal/inspect_client)$',
          '^(node-inspect/lib/internal/inspect_repl)$',
          '^(async_hooks)$',
          '^(punycode)$',
          '^(domain)$',
          '^(constants)$',
          '^(sys)$',
          '^(_linklist)$',
          '^(_stream_wrap)$',
        ],
      },
    },
    {
      name: 'not-to-deprecated',
      comment:
        'このモジュールは非推奨のnpmモジュール（またはそのバージョン）に依存しています。新しいバージョンにアップグレードするか、代わりとなるモジュールを見つけてください。非推奨のモジュールはセキュリティリスクとなる可能性があります。',
      severity: 'warn',
      from: {},
      to: {
        dependencyTypes: ['deprecated'],
      },
    },
    {
      name: 'no-non-package-json',
      severity: 'error',
      comment:
        'このモジュールは、package.jsonのdependenciesセクションに記載されていないnpmパッケージに依存しています。この状態は問題であり、（1）本番環境で利用できないか、（2）本番環境で保証されていないバージョンで利用される可能性があります。package.jsonのdependenciesにこのパッケージを追加してください。',
      from: {},
      to: {
        dependencyTypes: ['npm-no-pkg', 'npm-unknown'],
        // @next/env を package.json に足さない。next が同じ版で同梱するので、足すと next と版を 2 か所でそろえ続けることになるため
        pathNot: ['^node_modules/@next/env/'],
      },
    },
    {
      name: 'not-to-unresolvable',
      comment:
        'このモジュールはディスク上で解決できないモジュールに依存しています。npmモジュールであればpackage.jsonに追加する必要があります。',
      severity: 'error',
      from: {},
      to: {
        couldNotResolve: true,
        pathNot: [
          // dist/*.json は prebuild で生成されるビルド成果物のため lint 時には存在しない。
          // 生成済みかどうかは build パイプラインの責務であり、依存関係解析の対象外とする。
          '^~/dist/.*\\.json$',
          // styled-system は Panda CSS が `panda codegen`（npm prepare script）で生成する
          // 成果物で、--ignore-scripts でインストールする環境（CI 等）には実体が存在しない。
          // dist/*.json と同様、生成の要否は build パイプラインの責務とし解析対象外とする。
          // (/.*)? のような入れ子量指定子は safe-regex の star-height チェックに
          // 弾かれるため、量指定子を含まない2パターンに分けている。
          '^~/styled-system$',
          '^~/styled-system/',
          // build/lint/plugin.test.ts は、実体が plugin.mts の oxlint plugin を './plugin.mjs' で
          // import する(tsc は .mts を .mjs の指定で読む)。dependency-cruiser の
          // enhancedResolveOptions は extensionAlias を受け付けず、.mjs を .mts へ読み替えられない。
          '^\\./plugin\\.mjs$',
        ],
      },
    },
    {
      name: 'no-duplicate-dep-types',
      comment:
        'このモジュールは、package.json内で複数回（例えば、devDependenciesとdependenciesの両方で）記載されているnpmパッケージに依存しています。これは後にメンテナンスの問題を引き起こす可能性があります。',
      severity: 'warn',
      from: {},
      to: {
        moreThanOneDependencyType: true,
        // as it's pretty common to have a type import be a type only import
        // _and_ (e.g.) a devDependency - don't consider type-only dependency
        // types for this rule
        dependencyTypesNot: ['type-only'],
      },
    },

    /* rules you might want to tweak for your specific situation: */
    {
      name: 'not-to-spec',
      comment:
        'このモジュールはテストファイル（spec）に依存しています。テストファイルはコードをテストする単一の責任を持つべきです。もしその外の何かに使用されている場合は、それを（例えば）別のユーティリティやヘルパーに分離してください。',
      severity: 'error',
      from: {},
      to: {
        path: '[.](spec|test)[.](js|mjs|cjs|ts|ls|coffee|litcoffee|coffee[.]md)$',
      },
    },
    {
      name: 'not-to-dev-dep',
      severity: 'error',
      comment:
        'このモジュールはpackage.jsonのdevDependenciesセクションにリストされているnpmパッケージに依存していますが、本番環境にデプロイされる可能性があります。package.jsonのdependenciesセクションにのみ記載するようにしてください。',
      from: {
        path: '^(src)',
        pathNot: [
          '[.](spec|test)[.](js|mjs|cjs|jsx|ts|tsx|ls|coffee|litcoffee|coffee[.]md)$',
          '[.]stories[.](js|mjs|cjs|ts|tsx)$',
        ],
      },
      to: {
        dependencyTypes: ['npm-dev'],
        // type only dependencies are not a problem as they don't end up in the
        // production code or are ignored by the runtime.
        dependencyTypesNot: ['type-only'],
        pathNot: ['node_modules/@types/'],
      },
    },
    {
      name: 'optional-deps-used',
      severity: 'info',
      comment:
        'このモジュールはpackage.jsonでオプションとして指定されているnpmパッケージに依存しています。これは限られた状況でしか意味をなさないため、注意が必要です。',
      from: {},
      to: {
        dependencyTypes: ['npm-optional'],
      },
    },
    {
      name: 'peer-deps-used',
      comment:
        'このモジュールはpackage.jsonでピア依存として指定されているnpmパッケージに依存しています。このモジュールがプラグイン等であれば問題ないですが、それ以外の場合は注意が必要です。',
      severity: 'warn',
      from: {},
      to: {
        dependencyTypes: ['npm-peer'],
      },
    },
  ],
  options: {
    /* conditions specifying which files not to follow further when encountered:
       - path: a regular expression to match
       - dependencyTypes: see https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md#dependencytypes-and-dependencytypesnot
       for a complete list
    */
    doNotFollow: {
      path: [
        'node_modules',
        '^styled-system', // Panda CSS 生成コード。内部依存(型循環含む)は解析対象外とする
      ],
    },

    /* false (the default): ignore dependencies that only exist before typescript-to-javascript compilation
       true: also detect dependencies that only exist before typescript-to-javascript compilation
       "specify": for each dependency identify whether it only exists before compilation or also after
     */
    tsPreCompilationDeps: 'specify',

    /* TypeScript project file ('tsconfig.json') to use for
       (1) compilation and
       (2) resolution (e.g. with the paths property)

       The (optional) fileName attribute specifies which file to take (relative to
       dependency-cruiser's current working directory). When not provided
       defaults to './tsconfig.json'.
     */
    tsConfig: {
      fileName: 'tsconfig.json',
    },

    /* options to pass on to enhanced-resolve, the package dependency-cruiser
       uses to resolve module references to disk. You can set most of these
       options in a webpack.conf.js - this section is here for those
       projects that don't have a separate webpack config file.

       Note: settings in webpack.conf.js override the ones specified here.
     */
    enhancedResolveOptions: {
      /* List of strings to consider as 'exports' fields in package.json. Use
         ['exports'] when you use packages that use such a field and your environment
         supports it (e.g. node ^12.19 || >=14.7 or recent versions of webpack).

         If you have an `exportsFields` attribute in your webpack config, that one
         will have precedence over the one specified here.
      */
      exportsFields: ['exports'],
      /* List of conditions to check for in the exports field. e.g. use ['imports']
         if you're only interested in exposed es6 modules, ['require'] for commonjs,
         or all conditions at once `(['import', 'require', 'node', 'default']`)
         if anything goes for you. Only works when the 'exportsFields' array is
         non-empty.

        If you have a 'conditionNames' attribute in your webpack config, that one will
        have precedence over the one specified here.
      */
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      /*
         The extensions, by default are the same as the ones dependency-cruiser
         can access (run `npx depcruise --info` to see which ones that are in
         _your_ environment. If that list is larger than what you need (e.g.
         it contains .js, .jsx, .ts, .tsx, .cts, .mts - but you don't use
         TypeScript you can pass just the extensions you actually use (e.g.
         [".js", ".jsx"]). This can speed up the most expensive step in
         dependency cruising (module resolution) quite a bit.
       */
      extensions: ['.js', '.jsx', '.ts', '.tsx', '.d.ts'],
      /*
         If your TypeScript project makes use of types specified in 'types'
         fields in package.jsons of external dependencies, specify "types"
         in addition to "main" in here, so enhanced-resolve (the resolver
         dependency-cruiser uses) knows to also look there. You can also do
         this if you're not sure, but still use TypeScript. In a future version
         of dependency-cruiser this will likely become the default.
       */
      mainFields: ['main', 'types', 'typings'],
    },
    reporterOptions: {
      dot: {
        /* pattern of modules that can be consolidated in the detailed
           graphical dependency graph. The default pattern in this configuration
           collapses everything in node_modules to one folder deep so you see
           the external modules, but not the innards your app depends upon.
         */
        collapsePattern: 'node_modules/(@[^/]+/[^/]+|[^/]+)',
      },
      archi: {
        /* pattern of modules that can be consolidated in the high level
          graphical dependency graph. If you use the high level graphical
          dependency graph reporter (`archi`) you probably want to tweak
          this collapsePattern to your situation.
        */
        collapsePattern: '^(packages|src|lib|app|bin|test(s?)|spec(s?))/[^/]+|node_modules/(@[^/]+/[^/]+|[^/]+)',
      },
      text: {
        highlightFocused: true,
      },
      /** @see https://github.com/sverweij/dependency-cruiser/blob/main/doc/options-reference.md#markdown */
      markdown: {
        // Whether or not to show a title in the report. Defaults to true.
        showTitle: true,
        // The text to show as a title of the report.
        title: '## dependency-cruiser 禁断の依存性チェック - 検索結果',

        // Whether or not to show a summary in the report
        showSummary: true,
        // Whether or not to give the summary a header
        showSummaryHeader: true,
        // The text to show as a header on top of the summary
        summaryHeader: '### 概要',
        // Whether or not to show high level stats in the summary
        showStatsSummary: true,
        // Whether or not to show a list of violated rules in the summary
        showRulesSummary: true,
        // Whether or not to show a detailed list of violations
        showDetails: true,
        // Whether or not to show ignored violations in the detailed list.
        includeIgnoredInDetails: true,
        // Whether or not to give the detailed list of violations a header
        showDetailsHeader: true,
        // The text to show as a header on top of the detailed list of violations
        detailsHeader: '### すべての違反',
        // Whether or not to collapse the list of violations in a <details> block
        // especially practical when the list of violations is still large.
        collapseDetails: true,
        // The text to in the <summary> section of the <details> block
        collapsedMessage: '違反が見つかりました - クリックして拡大',
        // The text to show when no violations were found
        noViolationsMessage: '違反は見つかりませんでした。',

        // Whether or not to show a footer (with version & run date) at the bottom of the report
        showFooter: false,
      },
    },
  },
};
// generated: dependency-cruiser@16.1.0 on 2024-01-27T14:34:43.198Z
