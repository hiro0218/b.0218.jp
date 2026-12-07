# AIアシスタント指示

## プロジェクト

TypeScript + React + Panda CSS を使用する Next.js ブログ。SSG、日本語コンテンツ、ML活用。

**言語**: すべての説明・コメント・ドキュメントは日本語（だ・である調）。技術用語とコードは英語。

## 全作業に共通する規則

- `npm run dev` の前に `npm run prebuild` を実行する（`dist/*.json` への静的 import に依存する）。`npm run build` は npm の pre スクリプトで `prebuild` を自動で実行するので、手で重ねて実行する必要はない。`npm run dev` は https://localhost:8080 で、HTTP では動かない。
- 規則を足すときは強制手段（型・lint・テスト）を併記する。「文書のみ」の規則は破っても何も落ちない。同じ誤りが 2 回起きたら、型・lint・テストへ上げる。
- 詳細な規則は [`docs/`](docs/README.md) にある。`.claude/rules/` は、触れたファイルに合う文書を案内する。案内された文書を `Read` で読んでから作業する。
- 特定の作業の手順は `.claude/skills/` の Skill にある: `update-dependencies`、`update-docs`、`change-components`、`fix-build-pipeline`、`oxlint-check`。
- プロジェクトのローカル CLI は `./node_modules/.bin/<tool>` を直接実行する（`npx` は「could not determine executable to run」で失敗することがある）。失敗した `npx` が出した件数（例: `Lint: 2 errors`）は信用せず、直接実行の結果だけで判定する。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
