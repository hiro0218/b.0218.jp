# コンテンツパイプライン規則

- 記事内容の誤りは `_article` の参照先リポジトリ（`.gitmodules`）で直し、`dist/` と `public/images/ogp/` の誤りは生成スクリプトで直す
- `SKIP_OGP=true npm run prebuild` は、OGP の出力やメタデータに関係しないローカル確認でだけ使う。`build/ogp/**`、OGP URL、OGP 画像の生成条件を変えたら、最終確認ではスキップしない
