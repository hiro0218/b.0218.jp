---
name: fix-build-pipeline
description: build パイプラインを直す。build/ 配下の生成スクリプト、build/prebuild.sh、dist の出力を変える。「prebuild が落ちるので直して」「build:article を直して」「dist の JSON に項目を足して」「dist のファイルを増やして」「記事の変換を直して」「検索インデックスの生成を直して」で使う。
---

## Read first

- `docs/architecture/content-pipeline.md`
- `docs/architecture/domain-vocabulary.md`
- `docs/conventions/testing.md`
- `build/shared/dist.ts`
- `build/prebuild.sh`
- `.github/workflows/pr-validation.yml`
- `.claude/skills/fix-build-pipeline/checklist.md`

## Steps

1. 直す段を `build/prebuild.sh` と `package.json` の `build:*` で特定する。段の順序と並列は `build/prebuild.sh` が決める。
2. 編集するのは `build/` 配下と、dist を読む `src` の側だけにする。`_article/` 配下、`dist/` 配下、`public/images/ogp/` 配下は編集しない。記事の内容の誤りは直さず、参照先のリポジトリで直すよう依頼者に伝える。
3. `dist/<キー>.json` の読み書きは、`build/shared/dist.ts` の `readDist`・`writeDist` を通す。記事ごとの JSON は `readDistPosts`・`writeDistPosts` を通す。
4. `DistFiles` のキーを足す・変える・消すときは、同じ変更の中で次を直す。
   - `build/shared/dist.ts` の `EMPTY_DIST`
   - `src` の `~/dist/<キー>.json` の静的 import（`rg -n "~/dist/" src` で全件を出す）
   - `docs/architecture/content-pipeline.md` の「出力先」に食い違いが出る記述
5. `.github/workflows/pr-validation.yml` の「Create dist fixtures」は `npm run dist:empty` のままにする。fixture のファイル名を workflow に手書きしない。
6. `npm run dist:empty` を手元で実行しない。環境変数 `CI` が空のときは何も書かずに失敗する（`build/shared/emptyDist.ts`）。手元の `dist/` は `npm run prebuild` で作る。
7. 変えた関数のテストを、対象と同じディレクトリの `*.test.ts` に足すか直す。
8. 調査のために足したログ・環境変数・実験コードを消す。`git diff` を読み、残っていないことを確かめる。
9. `./node_modules/.bin/tsrs --noEmit --skipLibCheck` を実行する。
10. `npm test` を実行する。
11. 編集した `*.ts` に Skill `oxlint-check` を実行し、続けて `npm run lint`、`npm run lint:deps`、`npm run knip` を実行する。
12. `SKIP_OGP=true npm run prebuild` を実行する。`build/ogp/` 配下、OGP の URL、OGP 画像の生成条件を変えたときは `npm run prebuild` を実行する。実行後に `git status` へ `_article` が出るのは submodule の更新で、戻さない。
13. dist の JSON の形、`DistFiles` のキー、`src/lib/source/` 配下を変えたときは、手順 12 と同じ `SKIP_OGP` の付け方で `npm run build` を実行する（`npm run build` は `prebuild` を自動で実行する）。
14. `build/prebuild.sh` の段を変えたら、update-docs スキルで `README.md` の prebuild の記述を合わせる。

## Checklist block

`.claude/skills/fix-build-pipeline/checklist.md` の全 ID を、完了報告に次の形で並べる。1 行に 1 ID を書き、省略しない。× の行には理由を 1 文で添える。

```
BLD-01: ○
BLD-02: × <理由>
```

## Done when

- `./node_modules/.bin/tsrs --noEmit --skipLibCheck` の終了コードが 0 である。
- `npm test` の終了コードが 0 である。
- `npm run lint`・`npm run lint:deps`・`npm run knip` の終了コードが 0 である。
- 手順 12 の prebuild の終了コードが 0 である。
- 手順 13 に当たる場合、`npm run build` の終了コードが 0 である。
- `git -C _article status --porcelain` の出力が 0 行である。
- checklist の全 ID に ○ か × が付いている。
