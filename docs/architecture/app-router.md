# App Router の構成指針

## Server First / SSG

- SSG を前提に、ビルド時のデータ読み込みを優先する

## client 境界と遅延読み込み

- 部品は静的に import する。遅延読み込みは、操作してから必要になり、初期 JS の増分が実測で大きいものだけにする（例: `UI/ZoomImage/Controller.tsx` の Dialog は、hover と focus を合図に読み込む）
- 遅延の理由が消えたら静的 import に戻す。増分は `npm run build:analyzer` で、記事ページの初期 JS を比べて測る
- レンダー中に `window`・`document` などのブラウザ API を読まない。機能検出は `useSyncExternalStore` で行う（`src/hooks/useClipboardCopy.ts` の `isSupported`）
- `document.body` へ portal する部品は、操作のあとにだけ描画する

## ページと Page 層の対応

- `src/app` のページが組み立てる Page 層の部品は、ホームが `Page/Home/`、アーカイブとタグ一覧が `Page/Archive/`、記事が `Page/Post/`、固定ページが `Page/Single/` にある

## 状態管理

- クライアント側でシリアライズ可能な状態（フィルタ、ページネーション等）は URL パラメータで管理する。SSG ページの動的セグメントは `generateStaticParams` で列挙する
- サーバー状態をクライアントストアに複製しない
