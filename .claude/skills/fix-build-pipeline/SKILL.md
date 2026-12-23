---
name: fix-build-pipeline
description: build/ 配下のコード（prebuild.sh と、そこから実行する記事の変換・派生データや索引・画像などの生成の各段）と、それが dist/ などに書く出力を変えるときに使う。失敗の修正に限らず、出力の項目・形式・見た目の変更、アルゴリズムやパラメータの変更、出力ファイルの追加、処理の高速化の検討も範囲である。依頼がサイトや生成物の症状・要望として書かれていても、変える先が build/ 配下なら使う。依頼から build/ が対象と見込めればコードを読む前に呼び、読み進めて build/ 配下を変えると分かったときも、編集や修正案を書く前に呼ぶ。src/ のコード、next build と Panda CSS の生成で出るエラー、記事データ（_article）の取得・更新、依存の更新は対象外である。
---

## Read first

- `docs/architecture/domain-vocabulary.md`
- `docs/conventions/testing.md`
- `build/shared/dist.ts`
- `build/shared/distFiles.ts`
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
