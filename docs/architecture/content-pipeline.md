# コンテンツパイプライン規則

## 🔴 重要ルール (CRITICAL)

- `_article/_posts/*.md` は Git submodule のため直接編集禁止

`_article` は外部 source of truth(別リポジトリ `https://github.com/hiro0218/article.git`。詳細は `.gitmodules` を参照)、`dist/` と `public/images/ogp/` は派生物である。手動編集は `prebuild` で上書きされ、記事・検索・OGP の整合性を壊すため、記事内容の修正は `_article` の参照先リポジトリ側で行い、パイプライン処理自体の修正は生成スクリプト側で行う。

## 出力先

- 生成物は `dist/` に出力する。dist の読み書きは、`build/shared/dist.ts` の `readDist`・`writeDist` を通す。同じファイルの `DistFiles` が、dist のファイル名と型の一覧である
- `DistFiles` のキー（`dist/<キー>.json` のファイル名）は、`src` の `~/dist/<キー>.json` の静的 import と、`.github/workflows/pr-validation.yml` の「Create dist fixtures」が作る `dist/<キー>.json` でも同じ名前を使う。キーを変えるときは 3 か所を同時に直す
- OGP 画像は `public/images/ogp/` に出力する
- 変換のキャッシュは `node_modules/.cache/` に出力する。link-preview の取得結果が `link-preview.json`、記事の変換結果が `post-conversion.json` で、どちらも書くのは `build/article/post.ts` だけである

## Prebuild

- `npm run dev` の前に `npm run prebuild` を実行する（`src/` が `dist/*.json` を静的 import するため）。`npm run build` は npm の pre スクリプトで `prebuild` を自動で実行するので、手で重ねて実行する必要はない
- 実体は `bash build/prebuild.sh`
- 実行すると `git submodule update --remote` で `_article` を追跡ブランチの最新コミットへ進める。この副作用で `git status` に `_article` の変更が現れることがある(記事内容の書き換えではない)

## パイプライン手順（要点）

1. `git submodule update --remote` で `_article` を追跡ブランチの最新コミットへ更新
2. `build:article` → `dist/*.json`（順次）
3. 以下を並列実行:
   - `build:similarity` → `dist/*.json`
   - `build:search` → `dist/*.json`
   - `build:popular` → `dist/*.json`
   - `build:category` → `dist/*.json`
4. `build:ogp` → `public/images/ogp/*.jpg`（`SKIP_OGP=true` でスキップ可）

`SKIP_OGP=true npm run prebuild` は OGP 出力や OGP メタデータに関係しないローカル確認でのみ使う。`build/ogp/**`、OGP URL、OGP 画像生成条件を変更した場合、最終確認ではスキップしない。

段の順序と並列は `build/prebuild.sh` が決める。上の手順は要点で、正確な手順は `build/prebuild.sh` を参照。

## 編集可能/不可

- ✅ `build/**/*`, `src/lib/post/`, `src/lib/tag/`, `src/lib/source/`, `src/app/**/page.tsx`
- ❌ `_article/_posts/*.md`, 生成された JSON, `public/images/ogp/*`
