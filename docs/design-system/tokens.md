# デザイントークン

デザイン値（トークン・色・余白）を追加・変更するときの運用規則を定める。判断の前提になる原則は [principles.md](./principles.md) にある。

## トークン階層

トークンは primitive（`src/ui/styled/theme/tokens/`）、semantic（`semanticTokens/`）、component-local（部品の中の CSS custom property）の 3 層で扱う。

- semantic token にするのは、複数箇所を同じ判断で動かす値（例: 反転面の背景を一括で変える）か、サイト全体の役割を表す値（例: ページ背景、フォーカスリング）だけにする。
- トークンを足す・変える前に、panda MCP の `get_tokens` / `get_semantic_tokens` で既存のトークンとの重複を確かめる。
- 一度しか使わない値は共通トークンにせず、利用箇所でパレットを直接参照するか、component-local な CSS custom property に閉じる。
- semantic token の定義には、名前だけで利用箇所が読み取れない場合に限り、1 行コメントで役割を補足する（実際の利用箇所を確認できるものだけに付ける）。

## 色の運用

色は、色相の多さではなく意味の差で使い分ける。

- 新しい色の役割は、色名ではなく役割名で命名する（`blueBox` ではなく `notePanel`）。追加時に、コントラスト、色以外での代替、ダークテーマへの耐性を確認する。
- パレットを直接参照するときは、段を次の用途の目安で選ぶ（Spectrum の規定ではなく、このリポジトリの運用に基づく区分）。
  - 25-100: 地と面
  - 200-500: 帯・チャートの棒などの濃い面、無効状態
  - 600-800: 副の文字、テキスト以外の静的な装飾
  - 900 以上: 主の文字色・アイコン・状態色
- 同じ意図の色参照が複数箇所に散り始めたら、semantic token への昇格を検討する。閾値は [file-placement.md](../architecture/file-placement.md#配置型-b-の昇格条件) の昇格条件に合わせる。

## 段の運用

- 余白の段は役割ごとに 1 つ割り当てる。600 以降の隣接段は比が 1.2〜1.33 倍で知覚差が小さいので、画面幅で同じ役割を広げる切り替えは隣接段でよい（page 700→800）。最も大きな区切りの section は段飛ばし（800→1000）にする。
- 余白・角丸・影の primitive の段は、使っていない段も消さない。段の並びを保つためである。
- 使う段（余白・角丸・影・重なり順）を増やすときは、実際の利用箇所を示す。

## 参照

- デザイン原則: [principles.md](./principles.md)
- 余白の決め方: [spacing.md](./spacing.md)
- タイポグラフィ: [typography.md](./typography.md)
- Panda CSS 規則: [styling.md](../conventions/styling.md)
- UI 命名: [terminology.md](./terminology.md)
