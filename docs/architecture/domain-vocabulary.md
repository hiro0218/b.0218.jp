# ドメイン語彙

型の形は `src/types/source.d.ts` を読む。ここには、型から読めない語の意味と、記事が一覧のどこに出ないかを書く。

## 呼び名

- **記事** — Post を指し、Page を含めない。Post と Page を合わせて言うときは Article と書く。変数・関数・型の宣言の名前では、記事に Post を使い、Article は HTML の article 要素と、Post と Page に共通のものにだけ使う（`build/lint/plugin.mts` の `local/post-naming` が、`oxlint.config.mts` の `POST_NAMING_ALLOWANCES` に無い名前を落とす。プロパティ名・引数名・ファイル名は検査しない）
- **Page** — 非記事の固定ページ（about、privacy など）の型。`Page/` 層（[layers.md](./layers.md)）とは別のもので、UI では `Page/Single/` と route group `(SinglePage)` が対応する
- **閲覧可能なタグ** — 件数 `count` が `TAG_VIEW_LIMIT`（`src/constants.ts`）以上の Tag。タグ一覧（`/tags`）に載り、タグ別ページとタグ別フィードを持つ。コード上は routable（`src/lib/tag/routing.ts`）、navigable（`src/app/(ArchivePage)/tags/page.tsx`）と呼ぶ
- **本筋外タグ** — 技術ブログの本筋でない話題の Tag。値は `src/lib/post/list.ts` の `IGNORED_POST_TAGS` にある。コード上は ignored（`isIgnoredPostTag()`）と呼ぶ

## 一覧に出ない記事

- **未来の日付の記事** — ビルド時点で `date` が未来の Post は、記事ページだけを生成し（直リンクで開ける）、一覧・タグ・検索・RSS・sitemap・関連記事に載せない。`IS_DEVELOPMENT` が `true` の preview ビルドでは一覧に載せる（`build/article/visibility.ts`）
- **noindex の記事** — frontmatter の `noindex` が `true` の Post は、記事ページで検索エンジンのインデックスを拒否し、トップと最近の記事・アーカイブ・タグ別一覧・関連記事の候補・検索インデックス・サイトマップ・フィードから除く。公開しても一覧に載せない投稿（サンプル記事など）に使う
- **サンプル記事** — `example.html` の記事。`EXCLUDE_SAMPLE_POSTS` が `true` の本番のデプロイ（`.github/workflows/deploy.yml`）では、記事ページも生成しない。ローカルと PR のプレビューでは生成する（`build/article/visibility.ts`）。記事の更新通知（`scripts/notify-bridgy-fed.sh`）の対象にもしない
- **本筋外タグの記事** — 最新記事（トップ、404 ページ、ほかに出す記事の無い記事ページ）に出さない。トップのタグの区画には、このタグ自体を出さない。定番記事（トップ、`/popular`、検索ダイアログ）、アーカイブ、タグ一覧、タグ別ページ、関連記事、検索結果、サイトマップ、フィードからは、このタグを理由に除かない

## Source と派生データ

- 派生データ（PostPopularityScores、PostSimilarityIndex、TagSimilarityScores、TagCategoryMap、検索インデックス）は Source（`src/lib/source/*`）の対象外で、必要な箇所で個別に読む。`src/lib/distLoader/` の fail-fast の機構を Source と共有しても、Source には昇格しない
