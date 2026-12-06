# Linting / oxlint・oxfmt 規則

lint は oxlint、整形は oxfmt で行う。設定は、リポジトリ直下の `oxlint.config.mts` と `oxfmt.config.mts` にある（TypeScript で書き、どちらも `defineConfig` を export する。コメントを書ける）。拡張子を `.mts` にするのは、`package.json` に `type` が無く、`.ts` だと Node が CommonJS として解析してから ES module として読み直し、警告を出すためである。自動で探すのは、oxlint が `.oxlintrc.json`・`.oxlintrc.jsonc`・`oxlint.config.ts`・`oxlint.config.mts`、oxfmt が `.oxfmtrc.json`・`.oxfmtrc.jsonc`・`oxfmt.config.ts`・`oxfmt.config.mts` で、`.js` の設定は `-c` で渡さないと読まれない。oxfmt は、JSON と TypeScript の設定が同時にあるとエラーになる。`overrides` の `files` は設定ファイルのあるディレクトリを基準に解決されるため、設定ファイルは直下に置く。別の場所の設定を `-c` で渡すと、`overrides` が当たらなくなる。

## 設定方針

`plugins` で使う規則群を選び、`categories` の `correctness`（明らかな誤りや無駄なコードを検出する規則の分類）を error にする。基本設定に無い規則の追加、重大度の変更、例外だけを `rules` と `overrides` に書く。`categories` で有効にしているため、`correctness` の規則は、設定に個別に書かなくても有効になる。oxlint の更新で `correctness` に規則が加わったとき、設定を変えずに有効になるかは未確認である。`options.reportUnusedDisableDirectives` を `error` にしてあり、不要になった抑制コメントは lint の error になる。`options.typeAware` で型情報を使う規則を有効にし、`options.typeCheck` で型エラーも oxlint の診断として出す。型情報は `tsrs` から得る。`correctness` の `typescript/no-useless-default-assignment` は、`strictNullChecks` が有効であることを前提にする。`tsconfig.json` は `strict: true` で `strictNullChecks` を有効にしている。`strict` を外すか `strictNullChecks: false` を書くと、検査したすべてのファイルで設定エラーになる。

| plugin       | 役割                                                          |
| ------------ | ------------------------------------------------------------- |
| `typescript` | TypeScript の型の書き方（`any` の禁止、型のみの import など） |
| `unicorn`    | JavaScript の誤りやすい書き方。`correctness` の規則だけを使う |
| `oxc`        | oxc 独自の規則（barrel ファイルの禁止）                       |
| `import`     | import・export の規則（default export の禁止）                |
| `react`      | React の規則（hooks の依存配列、`key`）                       |
| `jsx-a11y`   | JSX のアクセシビリティ                                        |
| `nextjs`     | Next.js の規則（`<img>` の使用など）                          |
| `vitest`     | テストの書き方。`**/*.test.{ts,tsx}` の override だけで使う   |

組み込みの plugin のほかに、JavaScript で書いた plugin を `overrides` の `jsPlugins` で読む。読むのは、[Playwright](#playwright) の `eslint-plugin-playwright` と、[自作の規則](#自作の規則)の `build/lint/plugin.mts` である。`jsPlugins` は alpha で、semver の対象外である。

### 整形

oxfmt の設定は `oxfmt.config.mts` にある。次の表に無い設定は oxfmt の既定（インデントは 2 スペース、セミコロンあり、`trailingComma: "all"`、`arrowParens: "always"`）である。`printWidth`・`singleQuote` を含め、Markdown・CSS・YAML を整形する Prettier（`package.json` の `prettier`）と同じ値になっている。

| 設定                         | 値                                                   | 補足                                                                                                             |
| ---------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `printWidth`                 | `120`                                                | 1 行の最大幅                                                                                                     |
| `singleQuote`                | `true`                                               | 文字列を単一引用符で書く                                                                                         |
| `embeddedLanguageFormatting` | `"off"`                                              | CSS-in-JS の中の CSS は整形しない。整形すると、`position-try-fallbacks` のような複数値の宣言が複数行に展開される |
| `sortImports`                | `partitionByNewline: true`、`newlinesBetween: false` | import を並べ替える。下の説明を参照                                                                              |

import の並べ替えは、整形（oxfmt の `sortImports`）で行う。昇順で、大文字小文字を区別しない（oxfmt の既定）。`partitionByNewline: true` により、空行で区切った import は区切りごとに並べる。`newlinesBetween: false` により、並べ替えで import の間に空行を足さない。JSX 属性の並べ替えは、oxlint・oxfmt のどちらにも無く、強制しない（[強制していない規則](#強制していない規則)）。

## ファイル除外

lint と整形は、除外のパターンが異なる。どちらも、`.gitignore` に書かれたパターン（`.next`、`dist`、`styled-system` など）は対象にしない。

### lint の対象と除外

`npm run lint` の oxlint は `src build scripts tests` を対象にする。`oxlint.config.mts` の `ignorePatterns` で、次を除く。

| パターン          | 理由                          |
| ----------------- | ----------------------------- |
| `_article`        | Git submodule（読み取り専用） |
| `.github/scripts` | CI スクリプトは対象外         |
| `public/**`       | 静的アセット                  |
| `**/*.config.js`  | 設定ファイルは lint 対象外    |

### 整形の対象と除外

`npm run lint` の oxfmt（`--check`）と `npm run lint:write` は、`src build scripts tests` を対象にする。`oxfmt.config.mts` の `ignorePatterns` で、次を除く。

| パターン          | 理由                               |
| ----------------- | ---------------------------------- |
| `**/*.css`        | CSS は Stylelint + Prettier で処理 |
| `.github/scripts` | CI スクリプトは対象外              |
| `_article`        | Git submodule（読み取り専用）      |

## npm scripts / AI 実行

- `npm run lint`: `oxlint src build scripts tests && oxfmt --check src build scripts tests`。CI の `lint` ジョブ（`.github/workflows/pr-validation.yml`）が実行する。型検査が `styled-system/` と `dist/*.json` の import を解決するため、このジョブは先に `panda codegen` と `npm run dist:empty` を実行する。`oxfmt --check` は整形の差分を確かめるだけで、ファイルを書き換えない。
- `npm run lint:css`: `stylelint "src/**/*.{css,ts,tsx}"`。CI の `lint` ジョブが `npm run lint` の後に実行する。コミット時は `nano-staged` が staged な `.css`・`.ts`・`.tsx` に `stylelint --fix` を実行する。検出する値（トークン以外の値、影と枠線、色相など）と、ファイル単位の例外の `VALUE_EXCEPTIONS` は、[styling.md](../conventions/styling.md#css-variables) にある。
- CI の `lint` ジョブは、`npm run lint:css` の後に `npm run lint:markup`・`npm run lint:deps`・`npm run lint:secrets`・`npm run knip` を、この順に実行する。どれかが 0 以外で終わると、ジョブが失敗する。
  - `npm run lint:markup`: `markuplint "src/**/*.{jsx,tsx}"`。
  - `npm run lint:deps`: `depcruise -X "^node_modules" -T err src build`。`.dependency-cruiser.js` の規則に当たる import を出力する。`err` の出力では、終了コードが severity `error` の違反の件数になる（`node_modules/dependency-cruiser/src/report/error.mjs` の `exitCode`）。severity が `warn`（`no-circular` など）と `info` の違反は表示だけで、ジョブを落とさない。`.dependency-cruiser.js` は、Panda CSS が生成する `styled-system/` の中の循環を `no-circular` から除き、`next` が同梱する `@next/env` を `no-non-package-json` から除く。
  - `npm run lint:secrets`: `git ls-files -z | xargs -0 secretlint --no-glob`。Git が追跡する全ファイルを、`.secretlintrc.json` の規則で検査する。コミット時の `nano-staged` の `secretlint` は staged なファイルだけを見るので、`--no-verify` のコミットや、このクローンの外で作ったコミットは、この検査で見つける。
  - `npm run knip`: 使われていない export・ファイル・依存を `knip.jsonc` の設定で検出する。`src/app` の entry は knip の Next plugin に任せる。そのため `page`・`layout`・`route` などの規約ファイルでは、Next の規約 export（`metadata`・`generateStaticParams` など）を未使用と報告しない。規約ファイルに足した規約外の export は、この検査では見つけられない。`build/similarity/preprocessWorker.ts` と `build/ogp/screenshot-worker.ts` は `path.join(__dirname, ...)` で動的に読まれ import では辿れないので、設定の `entry` に入れてある。nano-staged が文字列の中で呼ぶ `tsrs` は、`ignoreDependencies` に入れてある。
- `npm run lint:write`: `oxlint --fix --fix-suggestions src build scripts tests && oxfmt src build scripts tests`。
- コミット時は、`nano-staged` が staged な `**/*.{ts,tsx,js,mjs}` に `oxlint --fix`、`oxfmt`、`tsrs --noEmit --skipLibCheck` を順に実行する。`tsrs` は、TypeScript 7 の型検査器の Rust 実装（`package.json` の `tsrs`）で、`tsc` と同じ引数を受け取る。`oxlint` と `oxfmt` に `--no-error-on-unmatched-pattern` を付けるのは、`ignorePatterns` で除外されるファイルだけを渡すと、oxlint は `No files found to lint.` で終了コード 1、oxfmt は `Expected at least one target file.` で終了コード 2 になるためである。
- 編集ファイルだけを確認する場合は、`./node_modules/.bin/oxlint <files...>` と `./node_modules/.bin/oxfmt --check <files...>` を直接実行する（`npx` はこの作業環境で失敗することがある。詳細は [CLAUDE.md](../../CLAUDE.md) の npx 既知問題を参照）。
- AI セッション中の自動修正では [oxlint-check Skill](../../.claude/skills/oxlint-check/SKILL.md) を優先し、`--fix` までにとどめる。`--fix-suggestions` は、プログラムの挙動を変えうる修正も適用するため使わない。Claude Code では、`.claude/settings.json` の `permissions.deny` が、`--fix-suggestions` を含むコマンドと `npm run lint:write` を拒否する。
- 設定ファイルを編集した場合は、設定ファイルだけの変更でも読み込めることを確かめる。`oxlint.config.mts` は `./node_modules/.bin/oxlint src`、`oxfmt.config.mts` は `./node_modules/.bin/oxfmt --check src` を実行する。oxlint は、読み込みに失敗すると `Failed to parse oxlint configuration file.` を出して終了コード 1 になる（規則名の誤りも同じ）。oxfmt は、構文の誤りで `Failed to load configuration file.`、値の型の誤りで `Failed to parse configuration.` を出して終了コード 1 になる。存在しない設定名は、エラーにならずに無視されるため、`node_modules/oxfmt/configuration_schema.json` の設定名と見比べる。
- VS Code は、保存時に `source.fixAll.oxc` を実行する（`.vscode/settings.json`）。Oxc 拡張でこの設定が実際に動くかは未確認である。

## 意図的な例外

### 無効化・緩和（`correctness` からの変更）

`categories` の `correctness` に含まれる規則のうち、重大度か options を変えたものである。

| ルール                  | 設定                                | 理由                                        |
| ----------------------- | ----------------------------------- | ------------------------------------------- |
| `nextjs/no-img-element` | off                                 | ZoomImage・Logo 等で意図的に `<img>` を使用 |
| `no-unused-vars`        | error（`ignoreRestSiblings: true`） | 分割代入の残余は許容                        |

次の規則は、現在のコードに該当箇所があるため、off にしている。有効にしたい場合は、該当箇所の修正とセットで行う。

| ルール                                            | 検出する内容                                    |
| ------------------------------------------------- | ----------------------------------------------- |
| `jsx-a11y/prefer-tag-over-role`                   | `role` 属性ではなく、対応する HTML のタグを使う |
| `jsx-a11y/no-noninteractive-element-interactions` | 操作できない要素にイベントハンドラーを付けない  |
| `jsx-a11y/control-has-associated-label`           | 操作する要素にテキストのラベルを付ける          |
| `unicorn/no-useless-spread`                       | 不要なスプレッドで新しい配列を作らない          |
| `nextjs/no-assign-module-variable`                | `module` 変数へ代入しない                       |

`next.config.mjs` は `npm run lint` の対象ではないが、コミット時の oxlint は対象にする。

### 厳格化・追加（`correctness` 以外を有効にしたもの）

| ルール                                | 設定  | 理由                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `typescript/no-explicit-any`          | error | TypeScript `any` 禁止を機械的に強制                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `typescript/consistent-type-imports`  | error | 型のみの import を `import type` にそろえる。`disallowTypeAnnotations: false` で、テストの `importOriginal<typeof import('...')>()` の型注釈を許す                                                                                                                                                                                                                                                                                                                                  |
| `typescript/ban-ts-comment`           | error | `@ts-ignore`・`@ts-nocheck` を禁止し、`@ts-expect-error` には 3 文字以上の説明を求める（[抑制コメントの使用基準](#抑制コメントの使用基準)）                                                                                                                                                                                                                                                                                                                                         |
| `react/no-array-index-key`            | error | `key` に配列の添字を使わない（データに固有の値を使う）                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `react/forbid-dom-props`              | error | `closedby`・`interestfor` 属性を使わない。`browserslist` の下限のブラウザが対応していない（[dynamic-element.md](../components/dynamic-element.md)）                                                                                                                                                                                                                                                                                                                                 |
| `oxc/no-barrel-file`                  | error | パフォーマンス。re-export を集めた barrel ファイルを作らない。`threshold: 0` で、再 export する module が 1 つでもあれば検出する。検出するのは `export *` 形式だけで、ほかの形式の barrel は `build/shared/publicEntries.test.ts` が検出する（[レイヤー依存 / import](#レイヤー依存--import)）                                                                                                                                                                                      |
| `import/no-default-export`            | error | `src/components/` の default export を禁止する。stories（`*.stories.{ts,tsx}`）は、Storybook が default export を要するため対象外                                                                                                                                                                                                                                                                                                                                                   |
| `no-else-return`                      | error | `return` のあとの不要な `else` を禁止する                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `no-useless-return`                   | error | 何も変えない `return` を禁止する                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `no-warning-comments`                 | error | `TODO`・`FIXME`・`XXX` で始まるコメントを禁止する。直すか、Issue に起こす                                                                                                                                                                                                                                                                                                                                                                                                           |
| `react/no-unstable-nested-components` | error | 部品の中で部品を定義しない。描画のたびに作り直され、状態が失われる                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `vitest/no-disabled-tests`            | error | テストを `skip` で飛ばして通さない。直せていない欠陥は `test.fails` で残す（[testing.md](../conventions/testing.md#既知の欠陥の残し方)）                                                                                                                                                                                                                                                                                                                                            |
| `vitest/no-focused-tests`             | error | `only` で一部のテストに絞ったまま残さない                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `vitest/expect-expect`                | error | 何も検証しないテストを残さない                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `typescript/array-type`               | error | 配列型を `T[]` にそろえる（`default: 'array'`）                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `typescript/consistent-type-exports`  | error | 型だけの export を `export type` にする。型情報を使う規則で、`options.typeAware` で動く                                                                                                                                                                                                                                                                                                                                                                                             |
| `no-console`                          | error | `console` を残さない。`console.error`・`console.warn` だけは許す。`src/` には、ブラウザでの失敗を知らせる手段がほかに無いためである。`build/**/*.{ts,tsx}` は override で許す分も外し、出力の書式を決める `build/shared/logger.ts` だけを off にする                                                                                                                                                                                                                                |
| `typescript/no-unsafe-type-assertion` | error | JSON・外部 API・HTML の解析結果を型アサーションで決めつけない。`unknown` で受けて型ガードを通す。対象は `build/**/*.{ts,tsx}`、`src/lib/**/*.{ts,tsx}`、`src/components/Page/_shared/HTMLParser.tsx`、`src/components/Page/_shared/HTMLParser/**/*.{ts,tsx}` で、テスト（`**/*.test.{ts,tsx}`）は除く。理由を書いた抑制コメントは、build が JSON を検証せずに読む `build/shared/dist.ts` の `parseUnverifiedJson` と、`src/components/Page/_shared/HTMLParser/childNodes.ts` にある |
| `vitest/no-conditional-expect`        | error | 条件次第で検証が飛ぶテストを書かない                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `local/prefer-role-query`             | error | テストの要素を `querySelector`・`*ByTestId` でなく、ロールとアクセシブルな名前で探す。対象は `**/*.test.{ts,tsx}` と `tests/**/*.{ts,tsx}` で、許可は `DOM_QUERY_ALLOWANCES` に書く（[自作の規則](#自作の規則)）                                                                                                                                                                                                                                                                    |

### Playwright

oxlint の組み込みプラグインに Playwright 用のものは無い。`tests/**/*.{ts,tsx}` に限り、ESLint 用の `eslint-plugin-playwright` を oxlint の `jsPlugins` で読み、次の 10 規則を使う。`eslint` は `eslint-plugin-playwright` の peer 依存を満たすためだけに入れてあり、lint には使わない。

| ルール                                | 設定  | 理由                                                                  |
| ------------------------------------- | ----- | --------------------------------------------------------------------- |
| `playwright/no-networkidle`           | error | [testing.md](../conventions/testing.md) の deterministic な待機に整合 |
| `playwright/no-wait-for-timeout`      | error | タイムアウトベースのアサーション禁止                                  |
| `playwright/no-wait-for-navigation`   | error | deprecated API でレースが起きやすい                                   |
| `playwright/no-force-option`          | error | `{ force: true }` は根本的な問題を隠す                                |
| `playwright/missing-playwright-await` | error | async API の await 漏れは致命的バグ                                   |
| `playwright/no-page-pause`            | error | `page.pause()` の commit 残留を防ぐ                                   |
| `playwright/no-wait-for-selector`     | error | locator API を使う                                                    |
| `playwright/no-element-handle`        | error | locator API を使う                                                    |
| `playwright/no-eval`                  | error | locator API を使う                                                    |
| `playwright/no-useless-await`         | error | 不要な await の検出                                                   |

### 自作の規則

組み込みの規則と `eslint-plugin-playwright` に無い規則は、`build/lint/plugin.mts` に書き、`oxlint.config.mts` の override の `jsPlugins` で読む。plugin の名前は `local` で、規則は `local/<名前>` で指す。規則の検出と許可の効き方は、`build/lint/plugin.test.ts` が oxlint の `RuleTester`（`oxlint/plugins-dev`）で確かめ、`npm test` で動く。

`local/prefer-role-query` は、`**/*.test.{ts,tsx}` と `tests/**/*.{ts,tsx}` の `querySelector`・`querySelectorAll` と、`getByTestId`・`queryAllByTestId`・`findByTestId` などの `*ByTestId` の呼び出しを error にする。ロールと名前で同じ強さに確かめられない呼び出しだけを、`oxlint.config.mts` の `DOM_QUERY_ALLOWANCES` に、ファイル・第 1 引数・理由で許す。理由は、同じファイルの 4 つの定数（`NO_ROLE`・`MARKUP_CONTRACT`・`ARIA_HIDDEN`・`NOT_ANYWHERE`）にまとめてある。許可に当たる呼び出しがファイルから無くなると、同じ規則がその許可を error にする。許可を書く基準は [testing.md](../conventions/testing.md#対話する部品のテスト) にある。`eslint-plugin-testing-library` は、依存が増えるため入れていない。

## レイヤー依存 / import

層ごとの import の向きと、oxlint・dependency-cruiser のどちらが検出するかは、[layers.md](../architecture/layers.md#レイヤー依存関係) の表にまとめている。

禁止は、`overrides` の `no-restricted-imports` に書く。同じ規則の options は、後ろの override が前の override の options を置き換え、併合しない。そのため、`src/` の override の options は、どれも `oxlint.config.mts` の `srcRestrictedImports` で組み立てる。`srcRestrictedImports` は、`src/` に共通の禁止を毎回足し、そこへ override ごとの禁止を加える。共通の禁止を一部のファイルで外すときは、その override の `omit` に書く。`message` は、oxlint の既定の出力では `help:` の行に出る（`--format=unix` には出ない）。

`src/` に共通の禁止は次である。

- barrel（`**/index`）の import。barrel ファイルそのものは、`export *` 形式を `oxc/no-barrel-file` が、ほかの形式（`export { a } from './a'` と、import した名前を export し直すだけのファイル）を `build/shared/publicEntries.test.ts` が検出する。このテストが許す re-export だけのファイルは、`src/ui/styled.ts` だけである
- `~/build/**` の import（[build と src の import](#build-と-src-の-import)）
- `~/styled-system/*` の直接 import。`@/ui/styled` 経由に統一する。経由点の `src/ui/styled.ts` だけは、`omit` で除く
- `@/lib/distLoader/*` の import。`src/lib/` の下のファイルだけは、`omit` で除く
- UI module の内部ファイル（`@/components/UI/*/*`）の import。配置型 C の `@/components/UI/Layout/*` と `@/components/UI/Avatar/*` は除く。配置型 C を足したら、`oxlint.config.mts` の `UI_INTERNAL` にも足す。`src/components/` の全層について、配置型 B の内部実装を、その module の外から `@/components/...` で import していないかは、`build/shared/publicEntries.test.ts` が検査する（[file-placement.md](../architecture/file-placement.md)）
- 採らない API の import（[採らない API](#採らない-api)）

`src/components/UI/` には、層の向き（[layers.md](../architecture/layers.md#レイヤー依存関係)）に加えて、次の禁止がある。UI は入力を props で受け取るためである。

- `@/lib/source/*`・`@/lib/post/*`・`@/lib/tag/*`・`@/constants` の import
- `next/navigation` の `useSearchParams`・`usePathname`・`useRouter` の import
- `src/components/UI/Layout/` では、さらに `@/lib/**`・`@/types/**` の import（[layout.md](../components/layout.md)）

`src/app/**/page.tsx` と `src/app/**/_lib/*Page.tsx` では、`@/ui/styled` の `css`・`styled` の import も禁止する（[app-router.md](../architecture/app-router.md#pagetsx-にスタイルを定義しない)）。名前空間 import（`import * as x from '@/ui/styled'`）も検出する。この override は、`src/**/*.{ts,tsx}` の override より後ろに置く。前に置くと、後ろの override が options を置き換えて、`css`・`styled` の禁止が効かなくなる。`src/**/*.{ts,tsx}` の override が `src/` の個別の override より前にあることは、`build/shared/docConfigSync.test.ts` が検査する。

### 採らない API

`src/` で次の import を禁止する。

| import                                                                   | 理由                                                                                                                                                                          |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `react-aria`                                                             | hook は個別のパッケージ `@react-aria/*` から import する                                                                                                                      |
| `react-aria-components`                                                  | 初期 JS の予算がある（[dynamic-element.md](../components/dynamic-element.md)）                                                                                                |
| `react` の `useImperativeHandle`                                         | 親が hook を持つか、Provider と `use<名前>()` で公開する（[dynamic-element.md](../components/dynamic-element.md)）                                                            |
| `@react-aria/dialog` の `useDialog`、`@react-aria/focus` の `FocusScope` | 新規のモーダルは `<dialog>` と `showModal()` だけで作る。既存の `src/components/App/Search/SearchDialog.tsx` と `src/components/UI/ZoomImage/Dialog.tsx` だけは `omit` で許す |
| `react` の `useCallback`・`useMemo`                                      | React Compiler が memo 化する。コンパイラが最適化しない関数の中で要るときだけ、理由を書いて抑制する（[performance.md](../conventions/performance.md)）                        |
| `next/font`・`next/font/*`                                               | Web フォントを読み込まない                                                                                                                                                    |

### build と src の import

`build/**/*.{ts,tsx}` の override は、build が import してよいものを次のように絞る。

- barrel（`**/index`）の import を禁止する。
- `@/` の import は、build と runtime が共有する契約だけを許す。`@/**` を禁止し、`@/constants`・`@/types/*`・`@/lib/domain/embeddedContent`・`@/lib/tag/key`・`@/lib/search`・`@/lib/utils/isObject` を、`!` で始まる否定のパターンで除く。Source（`src/lib/source/`）は `~/dist/*.json` を静的に import するため、dist を作る側の build は import しない。
- `~/dist/**` の import を禁止する。dist は `build/shared/dist.ts` の `readDist`・`writeDist`（記事は `readDistPosts`・`writeDistPosts`）で読み書きする。

逆向きに、`src/` の `no-restricted-imports` を持つ override は、すべて `~/build/**` の import を禁止する。build はビルド時にだけ動くコードのためである。`no-restricted-imports` を持つ全 override に `**/index` があり、`src/` の override に `~/build/**` があることは、`build/shared/docConfigSync.test.ts` が検査する。ただし `src/components/Page/_shared/` の override は、`~/build/article/markdownToHtmlString` と `~/build/article/linkPreviewCache` を禁止から除く。往復の統合テスト（`HTMLParser.integration.test.tsx`）が、build の変換器とそのキャッシュを import するためである。`build/article/markdownToHtmlString/` の下のファイルは、ここでも禁止のままである。

## 抑制コメントの使用基準

以下のいずれかに該当する場合に許可する。理由コメントは必須である。

1. ルールの意図には合致するが、この箇所では別の制約により例外が妥当な場合。
2. SDK / 外部ライブラリの慣用パターンで逸脱が避けられない場合。

理由と不要な抑制は、次のように検査する。

| 抑制                               | 理由が無い場合                                                                                                               | 何も抑えていない場合                                                              |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `oxlint-disable`・`eslint-disable` | `build/shared/suppressions.test.ts` が、`--` のあとに理由の無い行を検出する。oxlint に、抑制コメントの理由を求める規則が無い | `reportUnusedDisableDirectives` で、lint の error                                 |
| `stylelint-disable`                | `stylelint.config.js` の `reportDescriptionlessDisables` で、`npm run lint:css` の error                                     | `stylelint.config.js` の `reportNeedlessDisables` で、`npm run lint:css` の error |
| `@ts-expect-error`                 | `typescript/ban-ts-comment` で、lint の error（説明は 3 文字以上）                                                           | 型検査の error（TS2578）                                                          |
| `@ts-ignore`・`@ts-nocheck`        | 理由を書いても、`typescript/ban-ts-comment` で lint の error。`@ts-expect-error` を使う                                      | 同左                                                                              |

抑制コメント（`oxlint-disable`・`eslint-disable`・`stylelint-disable`・`@ts-ignore`・`@ts-nocheck`・`@ts-expect-error`）と `as unknown as` の数は、`build/shared/suppressions.test.ts` が固定する。対象は `src`・`build`・`scripts`・`tests`・`.storybook` で、数が増えても減ってもテストが落ちる。増える場合は原因を直し、避けられないときだけ理由を書いたうえでテストの数を上げる。減らした場合はテストの数を下げる。

例外がプロジェクト全体に及ぶなら `warn` / `off`、特定箇所に閉じるなら抑制コメントを使う。
抑制コメントは局所的に診断を消す技術的負債である。コメントには rule id、外部制約、lint 準拠案が不適切な理由、維持すべき不変条件を含める。

### 書式

理由は `--` の後ろに書く（日本語も通る）。

| 範囲               | 書式                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------ |
| 次の 1 行          | `// oxlint-disable-next-line <規則名> -- <理由>`（`// eslint-disable-next-line` でも同じ） |
| 範囲               | `/* oxlint-disable <規則名> -- <理由> */` と `/* oxlint-enable <規則名> */` で挟む         |
| JSX の子要素の位置 | `{/* oxlint-disable-next-line <規則名> -- <理由> */}`                                      |

- 複数行のブロックコメントの中の指示子は読まれない。1 行で書く。
- 規則名は、設定と同じ名前で書く。プラグインの規則は `jsx-a11y/anchor-has-content` のようにプラグイン名つき、基本の規則は `no-restricted-imports` のように名前だけである。診断に表示される `typescript(no-explicit-any)` のような括弧の表記は、抑制コメントでは通らない。
- 不要になった抑制コメントは、`reportUnusedDisableDirectives` により lint の error になる。
- 実例は、`src/components/UI/IconLink.tsx`（次の 1 行）と `src/components/UI/CodeBlock.tsx`（JSX の子要素の位置）にある。

## 強制していない規則

次の規則は、lint でも整形でも強制していない。再び強制する場合は、「同等の規則」を手がかりにする。

| 規則の目的                                                                | 強制しない理由                                                                                                             | 同等の規則                                                     |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 識別子の命名規則（PascalCase・camelCase）の強制                           | oxlint に同等の規則が無い。camelCase でない名前を意図して使う箇所（定数、外部 API のスネークケース、環境変数名など）もある | typescript-eslint の `naming-convention`。oxlint には無い      |
| 正規表現リテラルを関数の外（モジュールの先頭）に置く                      | oxlint に同等の規則が無い                                                                                                  | oxlint に無い。他の道具の同等の規則は調べていない              |
| JSX の `cond && <X />` で、`cond` が数値のとき `0` が描画される誤りの検出 | oxlint に同等の規則が無い                                                                                                  | eslint-plugin-react の `jsx-no-leaked-render`。oxlint には無い |
| JSX 属性の並べ替え                                                        | oxlint・oxfmt のどちらにも無い                                                                                             | eslint-plugin-react の `jsx-sort-props`。oxlint には無い       |

## 参照

- レイヤー依存: [layers.md](../architecture/layers.md#レイヤー依存関係)
- TypeScript 規約: [typescript.md](../conventions/typescript.md)
- スタイリング: [styling.md](../conventions/styling.md)
- E2E/VRT: [testing.md](../conventions/testing.md)
- oxlint: [oxlint の使い方](https://oxc.rs/docs/guide/usage/linter)、[JS plugins](https://oxc.rs/docs/guide/usage/linter/js-plugins.html)
- oxfmt: [oxfmt の使い方](https://oxc.rs/docs/guide/usage/formatter)
