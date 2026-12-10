---
name: fix-build-pipeline
description: build パイプラインを直す。build/ 配下の生成スクリプト、build/prebuild.sh、dist の出力を変える。「prebuild が落ちるので直して」「build:article を直して」「dist の JSON に項目を足して」「dist のファイルを増やして」「記事の変換を直して」「検索インデックスの生成を直して」で使う。
---

## Read first

- `docs/architecture/domain-vocabulary.md`
- `docs/conventions/testing.md`
- `build/shared/dist.ts`
- `build/prebuild.sh`

## Steps

1. 記事の内容の誤りは直さず、`_article` の参照先のリポジトリで直すよう依頼者に伝える。
2. `.github/workflows/pr-validation.yml` の「Create dist fixtures」は `npm run dist:empty` のままにする。fixture のファイル名を workflow に手書きしない。
3. 変えた関数ごとに、変更後の振る舞いを確かめるテストを、対象と同じディレクトリの `*.test.ts` に足すか直す。
4. `build/ogp/` 配下、OGP の URL、OGP 画像の生成条件を変えたときは、`SKIP_OGP` を付けない `npm run prebuild` を手元で実行する。CI は `SKIP_OGP=true` で実行する。
5. `build/prebuild.sh` の段を変えたら、update-docs スキルで `README.md` の prebuild の記述を合わせる。
6. 調査のために足したログ・環境変数・実験コードを消す。`git diff` を読み、残っていないことを確かめる。

## 報告

手順 1〜6 ごとに `○` か `× <理由>` を 1 行で書く。当てはまらない手順は ○ とする。
