---
name: update-dependencies
description: 依存を更新する。npm パッケージの版を上げ、lockfile を作り直し、CI と同じ検査を通す。「依存を更新して」「パッケージを上げて」「next を最新にして」「upgrade して」「chore(deps) を作って」「dependabot の PR を取り込んで」「Weekly NPM Update の PR を確認して」で使う。
---

## Read first

- `.github/workflows/scheduled-npm-dependencies-update.yml`（lockfile を作り直す npm の版 `lockfile_npm` と、その理由のコメント）
- `docs/conventions/performance.md`（`react`、`next`、`babel-plugin-react-compiler` を上げるとき）
- `node_modules/next/dist/docs/` の該当ガイド（`next` を上げるとき。インストール後に読む）

## Steps

1. 上げるパッケージと、更新の種類（major・minor・patch）と、`dependencies` か `devDependencies` かを書き出す。更新の前に `npm run knip` が終了コード 0 で終わることを確かめ、結果を報告に書く。
2. 上げ先の版を `https://registry.npmjs.org/<pkg>/latest` で確かめ、報告に書く。記憶の版番号を書かない。
3. lockfile を作り直した後に、`npm ci --ignore-scripts` と `./node_modules/.bin/panda codegen` を実行し、手元の `node_modules` を lockfile に合わせる。
4. `.node-version` を変えるときは、workflow の `lockfile_npm` のコメントにある順序（lockfile の再生成が先）に従う。
5. `_article` をコミットに含めない（`git diff --cached --name-only -- _article` の出力が 0 行）。

## 報告

手順 1〜5 ごとに `○` か `×（理由）` を書く。当てはまらない手順は `○（対象外: 理由）` と書く。× が 1 つでもあれば完了と報告しない。
