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
  - 600-800: 副の文字（700 以上）、テキスト以外の静的な装飾
  - 900 以上: 主の文字色（900）・アイコン・状態色
  - 文字色の 600 以下と 1000 は、`stylelint.config.js` の `declaration-property-value-disallowed-list`（`npm run lint:css`）が落とす
- 同じ意図の色参照が複数箇所に散り始めたら、semantic token への昇格を検討する。閾値は [file-placement.md](../architecture/file-placement.md#配置型-b-の昇格条件) の昇格条件に合わせる。

## 段の運用

- 画面幅で同じ役割を広げる切り替えは、隣の段へ動かす（page 700→800、section 800→1000）。
- 余白の primitive の段は、4・8・12・16・24・32・48・64・96 だけにする。隣の段との差が小さい段（2・40・80）を足すと、同じ関係の余白が場所ごとに別の値に割れるためである（段は `src/ui/styled/theme/tokens/spacing.ts` にあり、そこに無い `--spacing-<数字>` は `build/shared/designTokens.test.ts` が落とす。`spacing.ts` に段を足さないことは文書のみ）。
- 角丸・影の primitive の段は、使っていない段も消さない。段の並びを保つためである。
- 使う段（余白・角丸・影・重なり順）を増やすときは、実際の利用箇所を示す。
