#!/usr/bin/env bash
# 代表ページの Core Web Vitals(LCP / CLS / FCP / TBT)を、モバイルとデスクトップの両方で Lighthouse で測り、
# LHR(JSON)を出力ディレクトリへ置く。.github/workflows/cwv.yml から呼ぶ。
#
# 使い方: bash scripts/cwv-measure.sh <lighthouse の実行ファイル> <出力ディレクトリ> <測るサイトの URL> [<分担>]
#   <測るサイトの URL>  .github/workflows/preview.yml がデプロイしたプレビューの URL(例: https://<名前>.<サブドメイン>.workers.dev)。末尾に / を付けない
#   <分担>  <番号>/<総数>(例: 1/12)。回・端末・ページを通した測定の連番を総数で割った余りで分け、番号の担当だけ測る。省略すると全部測る
# job を並列に分けて待ち時間を縮めるための引数である。分担はページ単位にせず、1 回の測定を単位にする。
# ページ単位だと、同じページの 3 回が同じ実行機に集まり、遅い実行機に当たると中央値もずれるため
# (CI の実行機の速さは job 間で最大 1.7 倍違い、同じ job の中ではほぼ変わらない)。
# 出力のファイル名は端末・ページ・回から決まるため、分担ごとの出力を 1 つのディレクトリへ集めても衝突せず、
# ファイル名の順が測定対象のページ順になる。
#
# 測る対象は、next dev や CI 内で立てた wrangler dev ではなく、デプロイ済みのプレビューにする。
# dev は未最適化の JS を配るため、同じページでも TBT が 2430ms(next start は 18ms)になり、PR 間の比較に使えない。
# wrangler dev を CI 内で立てると、プレビューとは別にビルドが要り、PR で見る URL と測る対象がずれる。
set -euo pipefail

lighthouse_bin="${1:?Lighthouse の実行ファイルを指定してください}"
out_dir="${2:?出力ディレクトリを指定してください}"
base="${3:?測るサイトの URL を指定してください}"
shard="${4:-1/1}"
if [[ ! "$base" =~ ^https?://[^/]+$ ]]; then
  echo "::error::測るサイトの URL は、パスと末尾の / を付けない https://<ホスト> の形にしてください: ${base}"
  exit 1
fi
if [[ ! "$shard" =~ ^[1-9][0-9]*/[1-9][0-9]*$ ]] || (("${shard%/*}" > "${shard#*/}")); then
  echo "::error::分担は <番号>/<総数> の形で、番号は総数以下にしてください: ${shard}"
  exit 1
fi
shard_index="${shard%/*}"
shard_count="${shard#*/}"

runs=3 # 中央値を取るため奇数にする。1 回だと外れ値がそのまま表に出る

# CWV はモバイルとデスクトップを別々に評価する(web.dev)ため、両方測る。
# desktop は Lighthouse の desktop プリセット(画面・回線・CPU の設定がデスクトップ用)で測る。
# mobile を先にしない。job の先頭で延びる TBT(下の測定ループを参照)が、mobile では判定を変えるため。desktop は延びても good に収まる。
form_factors=(desktop mobile)

# src/app のルートテンプレート 9 種類から 1 件ずつ選び、記事だけは HTML サイズが最大のものも加える。
# prerender 済みの全ページは測りきれないため、型ごとの代表で見る。
# .next/prerender-manifest.json から自動で選ぶ案は、Next.js の内部ファイルに依存するため採らない。
# 記事とタグは _article(submodule)の内容に依存し、prebuild が最新に更新するため、内容側の改名や削除でも壊れる。
paths=(
  /                      # トップ
  /20121112133354.html   # /[slug] 記事(HTML サイズが中央値)
  /202112010005.html     # /[slug] 記事(HTML サイズが最大)
  /archive               # 最大のページ(HTML が 1.6MB)
  /popular
  /tags
  /tags/CSS              # /tags/[slug](HTML サイズが最大)
  /tags/CSS/2            # /tags/[slug]/[page](HTML サイズが最大)
  /about
  /privacy
)

# 同じページの測定は、1 巡の測定数ずつ離れた連番になる。その間隔の倍数が分担の総数で割り切れると、別の回が同じ job に入り、
# 分担の総数が 1 巡の測定数より多いと、同じページの複数の回が job の先頭に当たる。どちらも中央値がずれるだけで、結果からは気づけない。
units_per_round=$((${#form_factors[@]} * ${#paths[@]}))
if ((shard_count > 1)); then
  for distance in $(seq 1 $((runs - 1))); do
    if ((shard_count > units_per_round || distance * units_per_round % shard_count == 0)); then
      echo "::error::分担の総数 ${shard_count} では、同じページの ${runs} 回を別々の job で測れません。1 巡の測定数は ${units_per_round} です。.github/workflows/cwv.yml の分担の数を変えてください"
      exit 1
    fi
  done
fi

# 外部の広告・計測スクリプトの通信を止める。通したままだと LCP が数秒単位で揺れる
# (/archive は 8 回中 4 回が 8.5 秒、残りが 2.4 秒に割れ、3 回の中央値でも吸収できない)。
# 止めると最大 3.5 秒に収まった(2026-10-05 の手元測定。下の 11 パターンで確認した構成)。
# 実際に通信が起きて止まるのは次の 4 ホストだけで、残りは入口が動いた場合の下流の通信先である。
#   googletagmanager.com               src/components/Functional/ThirdPartyScripts.tsx の GoogleAnalytics
#   googlesyndication.com              src/components/Functional/ThirdPartyScripts.tsx
#   fundingchoicesmessages.google.com  src/components/Functional/ThirdPartyScripts.tsx
#   news.google.com                    src/components/Functional/ThirdPartyScripts.tsx の publisher.js
# 外部の <Script> を足したら、ここにも足す。
blocked_patterns=(
  '*googlesyndication.com*'
  '*doubleclick.net*'
  '*adtrafficquality.google*'
  '*fundingchoicesmessages.google.com*'
  '*googletagmanager.com*'
  '*google-analytics.com*'
  '*news.google.com*'
  '*csp.withgoogle.com*'
  '*play.google.com*'
  '*www.google.com*'
  '*gstatic.com*'
)
blocked_flags=()
for pattern in "${blocked_patterns[@]}"; do
  blocked_flags+=("--blocked-url-patterns=${pattern}")
done

# デプロイの直後は、同じ URL でもリクエストごとに 200 と 404 が入れ替わる。
# 測る前に応答を確かめて待つ案は採らない。200 を確かめた直後の測定でも、ページや JS が 404 になるため。
# 回数と間隔の積は、この入れ替わりが収まるまでの時間より長くする。
max_attempts=10
retry_delay=10

# 測定の中でエラー(4xx・5xx)になった、測るサイト自身のファイルを 1 行ずつ出す。
# ページが 200 でも JS が 404 だと、Lighthouse は成功で終わり、JS の動かないページの値が表に混ざるため、LHR から拾う。
failed_requests() {
  jq -r --arg origin "${base}/" \
    '.audits["network-requests"].details.items[] | select((.url | startswith($origin)) and .statusCode >= 400) | "\(.statusCode) \(.url)"' "$1"
}

lh_log="$(mktemp)"
trap 'rm -f "$lh_log"' EXIT

# 同じページを runs 回続けて測らない。job の先頭の 1 回は TBT が数倍に延び、続けて測ると、分担したときに同じページの全部の回が
# それぞれの job の先頭に当たって、延びた値が中央値に出る(/ の mobile で、約 60ms が 783ms になった)。
# ファイル名の連番はゼロ埋めする。集計側はファイル名の順に読み、その順が表のページ順になるため。
#
# Lighthouse は進捗(LH:status)を 1 回あたり約 150 行 stderr に出し、60 回で 8,800 行を超える。
# 測り直しても測れなかったときだけ全文を出す。--quiet は失敗の原因まで消すため使わない。
# 失敗時のエラー文は URL を含まないため、どの端末のどのページかはこちらで出す。
# --disable-full-page-screenshot は、指標に使わない全ページのスクリーンショット
# (1 回あたり約 1.2 秒、LHR の約 15%)を撮らないために付ける。トレースの停止後に撮られるため、指標には影響しない。
# --skip-audits は、指標に使わない 3 監査を外して 1 回あたり約 0.5 秒縮める。この 3 つだけが要る gatherer も
# トレースの停止後に動くため、指標には影響しない(交互 4 回の測定で LCP / TBT / CLS は変わらなかった)。
# --no-sandbox は、CI の Linux ではサンドボックスが使えず Chrome の起動に失敗することがあるため付ける。
# 開くのは自前のページだけで、この job は書き込み権限も秘密情報も持たないため問題ない
# (記事の一部は CodePen の埋め込みと webmention.io の取得を含み、これらは止めていない)。
mkdir -p "$out_dir"
unit=0
for run in $(seq 1 "$runs"); do
  for form_factor in "${form_factors[@]}"; do
    # mobile は Lighthouse の既定と同じ値を明示する。配列を空にしないため
    # (bash 3.2 は set -u のとき、空の配列の展開に失敗する)。
    # 未知の端末は mobile として測らず、ここで止める(form_factors に足したら、ここにも足す)。
    case "$form_factor" in
      mobile) device_flags=(--form-factor=mobile) ;;
      desktop) device_flags=(--preset=desktop) ;;
      *)
        echo "::error::cwv-measure.sh が対応していない端末です: ${form_factor}。device_flags をここに足す"
        exit 1
        ;;
    esac

    index=0
    for path in "${paths[@]}"; do
      index=$((index + 1))
      unit=$((unit + 1))
      if (((unit - 1) % shard_count != shard_index - 1)); then
        continue
      fi
      report="${out_dir}/${form_factor}-$(printf '%02d' "$index")-${run}.json"
      for attempt in $(seq 1 "$max_attempts"); do
        if "$lighthouse_bin" "${base}${path}" \
          --only-categories=performance \
          --output=json \
          --output-path="$report" \
          --chrome-flags='--headless=new --no-sandbox --disable-gpu' \
          --disable-full-page-screenshot \
          --skip-audits=bf-cache,unsized-images,unused-css-rules \
          "${device_flags[@]}" \
          "${blocked_flags[@]}" 2>"$lh_log"; then
          reason="$(failed_requests "$report")"
          if [[ -z "$reason" ]]; then
            break
          fi
        else
          reason="$(tail -n 1 "$lh_log")"
        fi
        echo "failed ${form_factor} ${path} (${run}/${runs}, ${attempt}/${max_attempts}): ${reason}"
        if ((attempt == max_attempts)); then
          echo "::error::${form_factor} の ${path} を ${max_attempts} 回試しても測定できない(${run}/${runs})。404 などでページが無い場合は scripts/cwv-measure.sh の paths を見直す"
          cat "$lh_log" >&2
          exit 1
        fi
        sleep "$retry_delay"
      done
      echo "measured ${form_factor} ${path} (${run}/${runs})"
    done
  done
done
