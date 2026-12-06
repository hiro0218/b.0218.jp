---
name: update-dependencies
description: 依存を更新する。npm パッケージの版を上げ、lockfile を作り直し、CI と同じ検査を通す。「依存を更新して」「パッケージを上げて」「next を最新にして」「upgrade して」「chore(deps) を作って」「dependabot の PR を取り込んで」「Weekly NPM Update の PR を確認して」で使う。
---

## Read first

- `package.json`（`scripts`、`dependencies`、`devDependencies`、`overrides`）
- `.node-version`
- `.github/workflows/scheduled-npm-dependencies-update.yml`（`lockfile_npm` の値と、その理由のコメント）
- `.github/workflows/pr-validation.yml` と `.github/workflows/ci.yml`（CI が回す検査と build）
- `.github/dependabot.yml` と `.github/workflows/deps-dependabot-auto-merge.yml`（Dependabot の PR を取り込むとき）
- `docs/conventions/performance.md`（`react`、`next`、`babel-plugin-react-compiler` を上げるとき）
- `node_modules/next/dist/docs/` の該当ガイド（`next` を上げるとき。インストール後に読む）

## Steps

1. 上げるパッケージと、更新の種類（major・minor・patch）と、`dependencies` か `devDependencies` かを書き出す。更新の前に、`npm run knip` が終了コード 0 で終わることを確かめる（CI の `lint` ジョブが同じ検査を回す）。
2. 上げ先の版を `https://registry.npmjs.org/<pkg>/latest` で確かめる。記憶の版番号を書かない。
3. `package.json` の版を書き換える。版は完全一致で書く（`^` と `~` を付けない）。完全一致と、手順 4 の組の版の一致は、`build/shared/docConfigSync.test.ts` が検査する。手順 4 の組の並びはこのテストが読むので、書き方（`` `a` と `b` `` を `、` で区切る）を変えない。
4. 同じ版でそろえる組を一緒に上げる: `next` と `@next/third-parties`、`react` と `react-dom`、`@pandacss/dev` と `@pandacss/types`、`storybook` と `@storybook/*`、`vitest` と `@vitest/coverage-v8`、`markuplint` と `@markuplint/*`、`@playwright/test` と `playwright-chromium`。
5. lockfile を作り直す。workflow に `lockfile_npm` があれば、その値で `npx --yes <lockfile_npm の値> install --package-lock-only --ignore-scripts --no-audit --no-fund` を実行する。`package-lock.json` を手で編集しない。
6. lockfile を検証する: `npm ci --ignore-scripts --dry-run --no-audit --no-fund`。
7. `node_modules` を lockfile に合わせる: `npm ci --ignore-scripts`。続けて `./node_modules/.bin/panda codegen` を実行する。
8. `dist/` が無ければ `npm run prebuild` を実行する。手元で `npm run dist:empty` を実行しない（環境変数 `CI` が空のときは何も書かずに失敗する。`build/shared/emptyDist.ts`）。
9. 検査を順に実行する: `npm run lint`、`npm run lint:css`、`npm run lint:markup`、`npm run lint:deps`、`npm run lint:secrets`、`npm run knip`、`npm test`、`npm run test:stories`、`./node_modules/.bin/tsrs --noEmit --skipLibCheck`。
10. `npm run build` を実行する。`devDependencies` だけを変えたときも省かない。CI の `build` ジョブ（`.github/workflows/ci.yml`）が PR ごとに実行し、`e2e` ジョブがその成果物を使い、どちらにも `continue-on-error` が無い。`next build` は `devDependencies` の PostCSS プラグイン（`postcss.config.cjs`）と `next-build-id`（`next.config.mjs`）を読み、`prebuild` は `build/` の変換で `unified` などを読む。
11. 検査が落ちたら、原因の版と変更履歴を調べてコードか設定を直す。検査の無効化や `continue-on-error` で通さない。lint の違反は Skill `oxlint-check` の手順で直す。
12. `next dev` が Next 管理ブロックを書き換えたら、その差分を同じコミットに入れる。
13. Dependabot か `automated-npm-update` の PR を取り込むときは、その PR のブランチで手順 6 から 11 を行う。major と、minor 以上の本番依存は自動マージされないので、変更履歴を読んでから取り込む。

## Checklist block

作業の最後に `.claude/skills/update-dependencies/checklist.md` を Read し、全 ID を 1 行ずつ `DEP-01: ○` か `DEP-01: ×（理由）` の形で答える。当てはまらない項目は `○（対象外: 理由）` と書く。× が 1 つでもあれば完了と報告しない。

## Done when

- `npm ci --ignore-scripts --dry-run --no-audit --no-fund` の終了コードが 0 である。
- `npm run lint`・`npm run lint:css`・`npm run lint:markup`・`npm run lint:deps`・`npm run lint:secrets` の終了コードが 0 である。
- `npm test` と `npm run test:stories` の終了コードが 0 である。
- `./node_modules/.bin/tsrs --noEmit --skipLibCheck` の終了コードが 0 である。
- `npm run knip` が終了コード 0 で終わる。
- `npm run build` の終了コードが 0 である。
- `package.json` の `dependencies` と `devDependencies` に `^` か `~` で始まる版が 0 件である。
- `git diff --cached --name-only -- _article` の出力が 0 行である。
- checklist の全 ID が ○ である。
