#!/bin/bash
# Stop hook: unit テストか、変更したファイルの lint・format が落ちる状態のまま、Claude に作業を終えさせない。
# 直せない失敗で終了できなくならないように、同じ作業ツリーの状態で止めるのは 1 回だけにする。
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

[ -x node_modules/.bin/vitest ] || notify "unit テストと lint は未実行: $root に node_modules が無い"

state=$({
  git rev-parse HEAD
  git diff HEAD
  git ls-files --others --exclude-standard -z | xargs -0 shasum 2>/dev/null
} | shasum | cut -d' ' -f1)

cache=node_modules/.cache/claude-stop-test
mkdir -p "$cache"
[ "$(cat "$cache/passed" 2>/dev/null)" = "$state" ] && exit 0
[ "$(cat "$cache/blocked-$session" 2>/dev/null)" = "$state" ] &&
  notify "unit テストか、変更したファイルの lint・format が失敗したままである"

# HEAD から変えたファイルと未追跡のファイル。消したファイルは lint に渡さない
scripts=()
styles=()
while IFS= read -r file; do
  [ -f "$file" ] || continue
  case $file in
    src/* | build/* | scripts/* | tests/*)
      case $file in *.ts | *.tsx | *.js | *.jsx | *.mjs | *.mts) scripts+=("$file") ;; esac
      ;;
  esac
  case $file in src/*.css | src/*.ts | src/*.tsx) styles+=("$file") ;; esac
done < <({
  git diff --name-only HEAD
  git ls-files --others --exclude-standard
} | sort -u)

failures=''
check() {
  local label=$1 output
  shift
  if ! output=$(NO_COLOR=1 FORCE_HYPERLINK=0 "$@" 2>&1); then
    failures+="## ${label}"$'\n'"$(tail -n 40 <<<"$output")"$'\n\n'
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

if [ -z "$failures" ]; then
  printf '%s' "$state" >"$cache/passed"
  exit 0
fi

printf '%s' "$state" >"$cache/blocked-$session"
jq -n --arg output "$failures" '{
  decision: "block",
  reason: ("unit テストか、変更したファイルの lint・format が失敗している。変更に合わせて実装・テスト・書式を直してから終える。テストの削除・skip・期待値の緩和、lint の抑制コメントで通さない。直せないときは、理由を利用者に報告する。\n\n" + $output)
}'
