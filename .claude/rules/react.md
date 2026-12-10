---
paths:
  - 'src/**/*.tsx'
  - 'src/hooks/**/*'
  - 'next.config.mjs'
---

# React と Next.js のコード

作業の前に、次の文書のうち作業に当たるものを読み、従う。このファイルには規則を書かない。

- 常に読む: [app-router.md](../../docs/architecture/app-router.md)（SSG、client 境界と遅延読み込み、Page 層との対応、状態管理）
- 常に読む: [performance.md](../../docs/conventions/performance.md)（React Compiler が最適化する範囲、Web パフォーマンスの目標と画像）
- hook を足す・動かすとき: [dynamic-element.md](../../docs/components/dynamic-element.md) の「状態と公開 API」（`src/hooks/` に置く hook の条件）
