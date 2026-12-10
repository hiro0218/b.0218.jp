# Linting / oxlint・oxfmt 規則

設定ファイル（`oxlint.config.mts`・`oxfmt.config.mts`）はリポジトリ直下に置く。`overrides` の `files` は設定ファイルのあるディレクトリを基準に解決されるため、別の場所の設定を `-c` で渡すと `overrides` が当たらなくなる。拡張子が `.mts` なのは、`package.json` に `type` が無く、`.ts` だと Node が CommonJS として解析してから ES module として読み直し、警告を出すためである。`.js` の設定は `-c` で渡さないと読まれない。oxfmt は、JSON と TypeScript の設定が同時にあるとエラーになる。

## 違反の直し方

自動修正をすぐ適用せず、違反した規則の意図を確かめてから直す。

## 抑制コメントの使用基準

次のどちらかに当たる場合だけ許可する。理由のコメントは必須である。

1. 規則の意図には合うが、この箇所では別の制約により例外が妥当な場合
2. SDK・外部ライブラリの慣用パターンで、逸脱が避けられない場合

例外がプロジェクト全体に及ぶなら設定で `warn`・`off` にし、特定の箇所に閉じるなら抑制コメントを使う。抑制コメントには、rule id、外部の制約、lint に従う書き方が合わない理由、守るべき不変条件を書く。

## 強制していない規則

次は lint でも整形でも強制していない。強制するときは、挙げた同等の規則を手がかりにする。

- 識別子の命名（PascalCase・camelCase）: oxlint に同等の規則が無い。定数、外部 API のスネークケース、環境変数名など、camelCase でない名前を意図して使う箇所もある。同等の規則は typescript-eslint の `naming-convention`
- 正規表現リテラルを関数の外（モジュールの先頭）に置く: oxlint に同等の規則が無い。他の道具の同等の規則は調べていない
- JSX の `cond && <X />` で、`cond` が数値のとき `0` が描画される誤りの検出: oxlint に同等の規則が無い。同等の規則は eslint-plugin-react の `jsx-no-leaked-render`
- JSX 属性の並べ替え: oxlint・oxfmt のどちらにも無い。同等の規則は eslint-plugin-react の `jsx-sort-props`
