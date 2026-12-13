# Storybook VRT

Playwright で Storybook の各ストーリーをスクリーンショット比較する Visual Regression Testing（VRT）の運用手順。

## 前提

- ベースラインは GitHub Actions の `vrt-baseline` artifact（master push ごとに更新）が正
- ローカルのベースラインは参考扱い。CI（Ubuntu + 固定 Chromium）の結果を優先する
- 本 VRT は `storybook-static/` を静的サーブする方式のため、Storybook の dev server（port 6006）を並行起動する必要はない

## ローカル実行

### 1. ベースラインを取得する

```bash
gh auth status
npm run vrt:pull-baseline
```

master の最新 artifact を `tests/vrt/__snapshots__/` に展開する。未実行時は Artifact が存在しない可能性があるため、その場合は初回撮影として `npm run vrt:update` を実行する。

### 2. 差分チェック

```bash
npm run vrt
```

差分があると `test-results/` にアクチュアル画像と diff 画像が出力される。HTML レポートは `playwright-report/index.html`。

### 3. 意図的な UI 変更時のベースライン更新

```bash
npm run vrt:update
```

CI のベースラインは master merge 後の push で自動更新されるため、ローカル更新分を PR に含める必要はない（`__snapshots__/` は `.gitignore` 対象）。

### 4. UI モードでデバッグ

```bash
npm run vrt:ui
```

## スコープ

`tests/vrt/helpers/load-stories.ts` の `INCLUDE_PREFIXES` で対象を絞り込む。

## インタラクションの spec

`tests/vrt/` の `*.interaction.spec.ts` は、スクリーンショットを撮らず、ストーリーを実ブラウザで操作して確かめる。

- 失敗しても、CI のコメントは「差分あり」と表示する。画像の差分ではなく操作の失敗なので、`playwright-report` で失敗した spec を確かめる

## CI 挙動

`.github/workflows/vrt.yml` で実行する。

初回は master に `vrt-baseline` artifact が存在しないため PR 側は warning で続行する。master に merge 後の push で初ベースラインが生成される。

## トラブルシューティング

- フォント差で失敗する: `maxDiffPixelRatio: 0.01` で吸収しているが、OS 依存のレンダリング差でローカルと CI が一致しない場合は CI を正とする
- `storybook-static/index.json` が見つからない: 環境変数 `CI` を設定している場合と、`playwright test` を直接実行した場合は、ビルドが走らない。`npm run vrt:build` を先に実行する
- port 6006 が塞がっている: 既に `storybook dev` が起動していれば `webServer.reuseExistingServer` により再利用される
