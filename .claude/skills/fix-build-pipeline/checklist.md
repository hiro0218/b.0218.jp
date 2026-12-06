# fix-build-pipeline チェックリスト

- BLD-01: `docs/architecture/content-pipeline.md` と `build/shared/dist.ts` を、この作業の中で Read した
- BLD-02: `_article/` 配下のファイルを編集していない(`git -C _article status --porcelain` が 0 行)
- BLD-03: `dist/` 配下と `public/images/ogp/` 配下のファイルを、Edit・Write で編集していない
- BLD-04: 足した・変えた `dist/<キー>.json` の読み書きは、すべて `readDist`・`writeDist` を通している
- BLD-05: 足した・変えた `dist/posts/` 配下の読み書きは、すべて `readDistPosts`・`writeDistPosts` を通している
- BLD-06: `DistFiles` のキーの集合と `EMPTY_DIST` のキーの集合が一致している(`./node_modules/.bin/tsrs --noEmit --skipLibCheck` の終了コードが 0)
- BLD-07: `rg -n "~/dist/" src` が出す `<キー>` は、すべて `DistFiles` のキーにある
- BLD-08: `DistFiles` のキーを変えた場合、`docs/architecture/content-pipeline.md` の「出力先」に旧キーが残っていない(変えていなければ ○)
- BLD-09: `.github/workflows/pr-validation.yml` の `lint`・`test`・`stories` の各ジョブの「Create dist fixtures」の `run` が `npm run dist:empty` である
- BLD-10: `npm run dist:empty` を手元で実行していない
- BLD-11: 変えた関数ごとに、同じディレクトリの `*.test.ts` に、変更後の振る舞いを確かめるテストがある
- BLD-12: `npm test` の終了コードが 0 である
- BLD-13: `npm run lint`・`npm run lint:deps`・`npm run knip` の終了コードが 0 である
- BLD-14: `SKIP_OGP=true npm run prebuild` か `npm run prebuild` の終了コードが 0 である
- BLD-15: `build/ogp/` 配下、OGP の URL、OGP 画像の生成条件を変えた場合、`SKIP_OGP` を付けない `npm run prebuild` の終了コードが 0 である(変えていなければ ○)
- BLD-16: dist の JSON の形、`DistFiles` のキー、`src/lib/source/` 配下を変えた場合、`npm run build` の終了コードが 0 である(変えていなければ ○)
- BLD-17: `build/prebuild.sh` の段を変えた場合、`README.md` の prebuild の記述が `build/prebuild.sh` と一致している(変えていなければ ○)
- BLD-18: 調査用に足したログ・環境変数・実験コードが `git diff` に残っていない
