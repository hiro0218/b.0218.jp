# AIアシスタント指示

## プロジェクト

**言語**: すべての説明・コメント・ドキュメントは日本語（だ・である調）。技術用語とコードは英語。

## 全作業に共通する規則

- 規則を足すときは強制手段（型・lint・テスト）を併記する。同じ誤りが 2 回起きたら、型・lint・テストへ上げる。
- 詳細な規則は [`docs/`](docs/README.md) にある。`.claude/rules/` は、触れたファイルに合う文書を案内する。案内された文書を `Read` で読んでから作業する。
- プロジェクトのローカル CLI は `./node_modules/.bin/<tool>` を直接実行する（`npx` は「could not determine executable to run」で失敗することがある）。失敗した `npx` が出した件数は信用せず、直接実行の結果だけで判定する。

## 繰り返した誤りと、その強制手段

訂正を受けた誤りは、直したうえでこの表に足す。表にある規則をまた破ったら、文書でなく強制手段を直す。起きえなくなった行は消す。

| 規則                                                                                                                                                                              | 強制する仕組み                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 見た目の反応（面・枠・色）に `:focus`・`:focus-within` を使わない。クリックやタップで焦点が残り、離れても消えないため。`:focus-visible`・`:has(:focus-visible)`・`:active` を使う | `stylelint.config.js` の `selector-pseudo-class-disallowed-list`（`npm run lint:css`）                                                                                                                                                                                                                                                                                                                   |
| CI だけで落ちる状態を作らない。依存規則・未使用コード・markup も手元で通し、検査が読むファイルは同じコミットに入れる                                                              | `.claude/hooks/stop-test.sh` が、CI の `pr-validation.yml` と同じ `npm run lint:deps`・`knip`・`lint:markup` を実行して終了を止める。`dist/` は、Vitest が手元でも CI と同じ空の `EMPTY_DIST`（`build/shared/distFiles.ts`）に置き換え、本物を読むテストを落とす。それ以外の未追跡か `.gitignore` のファイル、コミットし忘れた変更に頼ったコミットは手元では止まらず、PR の `pr-validation.yml` で落ちる |
| 追跡済みの文書が指すファイルは、文書と同じコミットに入れる                                                                                                                        | `build/shared/docPaths.test.ts`（`npm test`）                                                                                                                                                                                                                                                                                                                                                            |
| 動きには `prefers-reduced-motion` の対を付ける                                                                                                                                    | `build/shared/reducedMotion.test.ts`（`npm test`）                                                                                                                                                                                                                                                                                                                                                       |
| 色・余白・文字・重なり順に直接値を書かない                                                                                                                                        | `stylelint.config.js` の `declaration-property-value-*`（`npm run lint:css`）                                                                                                                                                                                                                                                                                                                            |
| `next/link` の `prefetch` に `true` を渡さない。`#` で始まる `href` には `prefetch={false}` を付ける                                                                              | `build/lint/plugin.mts` の `local/link-prefetch` と、`IconLink` の `prefetch` の型（`npm run lint`）                                                                                                                                                                                                                                                                                                     |
| URL のホストを `includes`・`startsWith` などの文字列の部分一致で判定しない。`URL.parse(url)?.hostname` を `===` で比べる                                                          | `build/lint/plugin.mts` の `local/no-url-substring`（`npm run lint`）                                                                                                                                                                                                                                                                                                                                    |
| workflow の起動に `pull_request_target` を使わない                                                                                                                                | `build/shared/sourceConventions.test.ts`（`npm test`）                                                                                                                                                                                                                                                                                                                                                   |
| 同じ版でそろえるパッケージは、`.github/dependabot.yml` の `same-version-` のグループに足す                                                                                        | `build/shared/docConfigSync.test.ts`（`npm test`）が、グループの版が `package.json` でそろっているかを確かめる。グループへの足し忘れは検査しない                                                                                                                                                                                                                                                         |
| `@types/node` のメジャーは、`.node-version` の Node とそろえる                                                                                                                    | `.github/dependabot.yml` の `ignore` がメジャー更新の PR を作らせず、`build/shared/docConfigSync.test.ts`（`npm test`）が、そろっているかを確かめる                                                                                                                                                                                                                                                      |
| workflow の最上位に `permissions` を書く                                                                                                                                          | `build/shared/sourceConventions.test.ts`（`npm test`）                                                                                                                                                                                                                                                                                                                                                   |
| タグページの URL を `/tags/${slug}` のように手で組み立てない。`@/lib/tag/navigation` の `tagPath`・`tagPermalink` にタグ名とページ番号を渡す                                      | `build/lint/plugin.mts` の `local/tag-path`（`npm run lint`）                                                                                                                                                                                                                                                                                                                                            |
| 使われなくなった props・トークン・keyframes・`public/` のファイルを残さない                                                                                                       | `build/shared/unusedCode.test.ts`（`npm test`）。使われない export と依存は `npm run knip` が落とす。spread を受ける部品の props と、段でそろえた尺度（余白・角丸など）のトークンは検査しない                                                                                                                                                                                                            |

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
