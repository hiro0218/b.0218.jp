---
name: update-dependencies
description: 依存を更新する。npm パッケージの版を上げ、lockfile を作り直し、CI と同じ検査を通す。「依存を更新して」「パッケージを上げて」「next を最新にして」「upgrade して」「chore(deps) を作って」「dependabot の PR を取り込んで」「Weekly NPM Update の PR を確認して」で使う。
---

## Read first

- `package.json`（`scripts`、`dependencies`、`devDependencies`、`overrides`）
- `.node-version`
- `.github/workflows/scheduled-npm-dependencies-update.yml`（`lockfile_npm` の値と、その理由のコメント）
- `.github/workflows/pr-validation.yml`（CI が回す検査）
- `.github/dependabot.yml` と `.github/workflows/deps-dependabot-auto-merge.yml`（Dependabot の PR を取り込むとき）
- `docs/tooling/config-files.md`
- `docs/conventions/performance.md`（`react`、`next`、`babel-plugin-react-compiler` を上げるとき）
- `node_modules/next/dist/docs/` の該当ガイド（`next` を上げるとき。インストール後に読む）

## Steps

1. 上げるパッケージと、更新の種類（major・minor・patch）と、`dependencies` か `devDependencies` かを書き出す。更新の前に、`npm run lint:css` と `npm run lint:markup` の末尾の問題件数と、`npm run knip 2>&1 | wc -l` の行数を書き留める（この 3 つは基準で失敗しており、CI も回さないので、比べる相手は更新前の件数である）。
2. 上げ先の版を `https://registry.npmjs.org/<pkg>/latest` で確かめる。記憶の版番号を書かない。
3. `package.json` の版を書き換える。版は完全一致で書く（`^` と `~` を付けない）。
4. 同じ版でそろえる組を一緒に上げる: `next` と `@next/third-parties`、`react` と `react-dom`、`@pandacss/dev` と `@pandacss/types`、`storybook` と `@storybook/*`、`vitest` と `@vitest/coverage-v8`、`markuplint` と `@markuplint/*`、`@playwright/test` と `playwright-chromium`。
5. lockfile を作り直す。workflow に `lockfile_npm` があれば、その値で `npx --yes <lockfile_npm の値> install --package-lock-only --ignore-scripts --no-audit --no-fund` を実行する。`package-lock.json` を手で編集しない。
6. lockfile を検証する: `npm ci --ignore-scripts --dry-run --no-audit --no-fund`。
7. `node_modules` を lockfile に合わせる: `npm ci --ignore-scripts`。続けて `./node_modules/.bin/panda codegen` を実行する。
8. `dist/` が無ければ `npm run prebuild` を実行する。手元で `npm run dist:empty` を実行しない（本物の `dist/` を上書きする）。
9. 検査を順に実行する: `npm run lint`、`npm test`、`./node_modules/.bin/tsrs --noEmit --skipLibCheck`。続けて `npm run lint:css`、`npm run lint:markup`、`npm run knip 2>&1 | wc -l` を実行し、手順 1 の件数と比べる。
10. `dependencies` を変えたときは `npm run build` も実行する。
11. 検査が落ちたら、原因の版と変更履歴を調べてコードか設定を直す。検査の無効化や `continue-on-error` で通さない。lint の違反は Skill `oxlint-check` の手順で直す。
12. `next dev` が Next 管理ブロックを書き換えたら、その差分を同じコミットに入れる。
13. Dependabot か `automated-npm-update` の PR を取り込むときは、その PR のブランチで手順 6 から 11 を行う。major と、minor 以上の本番依存は自動マージされないので、変更履歴を読んでから取り込む。

## Checklist block

作業の最後に `.claude/skills/update-dependencies/checklist.md` を Read し、全 ID を 1 行ずつ `DEP-01: ○` か `DEP-01: ×（理由）` の形で答える。当てはまらない項目は `○（対象外: 理由）` と書く。× が 1 つでもあれば完了と報告しない。

## Done when

- `npm ci --ignore-scripts --dry-run --no-audit --no-fund` の終了コードが 0 である。
- `npm run lint` の終了コードが 0 である。
- `npm test` の終了コードが 0 である。
- `./node_modules/.bin/tsrs --noEmit --skipLibCheck` の終了コードが 0 である。
- `npm run lint:css` と `npm run lint:markup` の末尾の問題件数、`npm run knip 2>&1 | wc -l` の行数が、手順 1 に書き留めた更新前の値以下である。
- `dependencies` を変えた場合、`npm run build` の終了コードが 0 である。
- `package.json` の `dependencies` と `devDependencies` に `^` か `~` で始まる版が 0 件である。
- `git diff --cached --name-only -- _article` の出力が 0 行である。
- checklist の全 ID が ○ である。
