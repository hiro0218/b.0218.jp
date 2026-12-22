#!/bin/bash
# Stop hook: unit テストか、変更したファイルの lint・format、依存規則・未使用コード・markup の検査が落ちる状態のまま、Claude に作業を終えさせない。
# 依存規則・未使用コード・markup は CI の pr-validation.yml と同じ npm script を実行する。手元で通っても CI だけで落ちる状態を作らないため。
# 直せない失敗で終了できなくならないように、同じ作業ツリーの状態で止めるのは 1 回だけにする。
# どの失敗も直させる指示にしない。利用者の作業中の変更が原因の失敗も拾うので、それを書き換えさせることになる。
# stop_hook_active で通さない。ほかの Stop hook が止めた後も真になり、テストを直さないまま終えられる。

input=$(cat)
cwd=$(jq -r '.cwd // empty' <<<"$input")
session=$(jq -r '.session_id // "unknown"' <<<"$input")

root=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null)
[ -f "$root/vitest.config.mts" ] || root=$CLAUDE_PROJECT_DIR
cd "$root" || exit 1

notify() {
  jq -n --arg message "$1" '{systemMessage: $message}'
  exit 0
}

if [ ! -x node_modules/.bin/vitest ]; then
  message="unit テストと lint は未実行: $root に node_modules が無い"
  # 毎回は返さない。additionalContext は会話を続けさせるので、終了のたびに返すと終われなくなる
  told=${TMPDIR:-/tmp}/claude-stop-test-no-modules-$session
  if [ ! -e "$told" ] && : >"$told"; then
    # systemMessage だけにしない。利用者にしか届かず、Claude は未実行を知らないまま完了を報告する
    jq -n --arg message "$message" '{
      systemMessage: $message,
      hookSpecificOutput: {hookEventName: "Stop", additionalContext: ($message + "。報告では unit テストと lint を未実行と書く。")}
    }'
    exit 0
  fi
  notify "$message"
fi

state=$({
  git rev-parse HEAD
  git diff HEAD
  git ls-files --others --exclude-standard -z | xargs -0 shasum 2>/dev/null
} | shasum | cut -d' ' -f1)

cache=node_modules/.cache/claude-stop-test
mkdir -p "$cache"
[ "$(cat "$cache/passed" 2>/dev/null)" = "$state" ] && exit 0
[ "$(cat "$cache/blocked-$session" 2>/dev/null)" = "$state" ] &&
  notify "unit テストか、lint・format・依存規則・未使用コード・markup の検査が失敗したままである"

# HEAD から変えたファイルと未追跡のファイル。消したファイルは lint に渡さない
scripts=()
styles=()
markups=()
while IFS= read -r file; do
  [ -f "$file" ] || continue
  case $file in
    src/* | build/* | scripts/* | tests/*)
      case $file in *.ts | *.tsx | *.js | *.jsx | *.mjs | *.mts) scripts+=("$file") ;; esac
      ;;
  esac
  case $file in src/*.css | src/*.ts | src/*.tsx) styles+=("$file") ;; esac
  case $file in src/*.tsx | src/*.jsx) markups+=("$file") ;; esac
done < <({
  git diff --name-only HEAD
  git ls-files --others --exclude-standard
} | sort -u)

log=$root/$cache/last-failure-$session.log
: >"$log"
failures=''
check() {
  local label=$1 output total
  shift
  if ! output=$(NO_COLOR=1 FORCE_HYPERLINK=0 "$@" 2>&1); then
    printf '## %s\n%s\n\n' "$label" "$output" >>"$log"
    # 末尾だけを黙って渡さない。先に出た失敗が欠けたことに、Claude が気づけないため
    total=$(wc -l <<<"$output")
    if ((total > 40)); then
      output="(先頭の $((total - 40)) 行を省略した。全文は $log)"$'\n'"$(tail -n 40 <<<"$output")"
    fi
    failures+="## ${label}"$'\n'"$output"$'\n\n'
  fi
}

check 'npm test' npm test
if [ ${#scripts[@]} -gt 0 ]; then
  check 'oxlint' ./node_modules/.bin/oxlint --no-error-on-unmatched-pattern "${scripts[@]}"
  check 'oxfmt --check' ./node_modules/.bin/oxfmt --check "${scripts[@]}"
fi
if [ ${#styles[@]} -gt 0 ]; then
  check 'stylelint' ./node_modules/.bin/stylelint "${styles[@]}"
fi
if [ ${#scripts[@]} -gt 0 ]; then
  check 'npm run lint:deps' npm run lint:deps
  check 'npm run knip' npm run knip
fi
if [ ${#markups[@]} -gt 0 ]; then
  check 'npm run lint:markup' npm run lint:markup
fi

if [ -z "$failures" ]; then
  printf '%s' "$state" >"$cache/passed"
  exit 0
fi

printf '%s' "$state" >"$cache/blocked-$session"
jq -n --arg output "$failures" '{
  decision: "block",
  reason: ("unit テストか、lint・format・依存規則・未使用コード・markup の検査が失敗している。unit テストと依存規則・未使用コード・markup は作業ツリー全体、lint・format は HEAD との差分と未追跡のファイルが対象で、どれもこのセッションより前の変更を含みうる。今回の作業が原因なら、変更に合わせて実装・テスト・書式を直してから終える。今回の作業と無関係な変更が原因なら、直さずに利用者に報告して終える。テストの削除・skip・期待値の緩和、lint の抑制コメントで通さない。直せないときは、理由を利用者に報告する。\n\n" + $output)
}'
