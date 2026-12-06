# コンテンツパイプライン規則

## 重要ルール

- `_article/_posts/*.md` は Git submodule のため直接編集禁止
- 生成物の `dist/` と `public/images/ogp/` も直接編集禁止

`_article` は外部 source of truth(別リポジトリ `https://github.com/hiro0218/article.git`。詳細は `.gitmodules` を参照)、`dist/` と `public/images/ogp/` は派生物である。手動編集は `prebuild` で上書きされ、記事・検索・OGP の整合性を壊すため、記事内容の修正は `_article` の参照先リポジトリ側で行い、パイプライン処理自体の修正は生成スクリプト側で行う。

## 出力先

- 生成物は `dist/` に出力する。dist の読み書きは、`build/shared/dist.ts` の `readDist`・`writeDist` を通す。同じファイルの `DistFiles` が、dist のファイル名と型の一覧である
- `DistFiles` のキー（`dist/<キー>.json` のファイル名）は、`src` の `~/dist/<キー>.json` の静的 import と、同じファイルの `EMPTY_DIST` でも同じ名前を使う。キーを変えるときは 3 か所を同時に直す。`.github/workflows/pr-validation.yml` の「Create dist fixtures」は `npm run dist:empty` で `EMPTY_DIST` から作るので、workflow は直さない
- `npm run dist:empty`（`build/shared/emptyDist.ts`）が `EMPTY_DIST` を `dist/` へ書くのは、環境変数 `CI` が空でないときだけである。CI 以外では何も書かず、エラーを出して終了コード 1 で終わる。手元の `dist/` は prebuild が作ったもので、空の内容で上書きすると記事が消えるためである。手元で dist を作るときは `npm run prebuild` を実行する
- OGP 画像は `public/images/ogp/` に出力する
- 変換のキャッシュは `node_modules/.cache/` に出力する。link-preview の取得結果が `link-preview.json`、記事の変換結果が `post-conversion.json` で、どちらも書くのは `build/article/post.ts` だけである

## Prebuild

- `src/` が `dist/*.json` を静的 import するため、`dist/` に JSON が揃っていないと `npm run dev` は動かない。揃っていないときは、`npm run dev` の前に `npm run prebuild` を実行する（揃っているかは、次の項目の `predev` が確かめる）。`npm run build` は npm の pre スクリプトで `prebuild` を自動で実行するので、手で重ねて実行する必要はない
- `npm run dev` は、pre スクリプトの `predev`（`build/shared/checkDist.ts`）で、`EMPTY_DIST` のキーごとの `dist/<キー>.json` があるかを確かめる。1 つでも無ければ、無いファイルの名前を出して失敗し、`next dev` は起動しない。`predev` は有無を確かめるだけで、prebuild は実行しない。prebuild は `_article` を進めるため、dev のたびには実行しない
- 実体は `bash build/prebuild.sh`
- 実行すると `git submodule update --remote` で `_article` を追跡ブランチの最新コミットへ進める。この副作用で `git status` に `_article` の変更が現れることがある(記事内容の書き換えではない)

## パイプラインの段

段の順序と並列は `build/prebuild.sh` が決める。

`SKIP_OGP=true npm run prebuild` は OGP 出力や OGP メタデータに関係しないローカル確認でのみ使う。`build/ogp/**`、OGP URL、OGP 画像生成条件を変更した場合、最終確認ではスキップしない。
