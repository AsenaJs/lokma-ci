#!/usr/bin/env bash
set -u

usage='usage: exam/run.sh <path of lokma, or a package with it (.tgz)> <linux-x64 | linux-arm64 | darwin-arm64> [point ...]'
[ $# -ge 2 ] || { echo "$usage" >&2; exit 2; }
given=$1
SYSTEM=$2
shift 2
case $SYSTEM in
  linux-x64 | linux-arm64 | darwin-arm64) ;;
  macos-arm64) SYSTEM=darwin-arm64 ;;
  *) echo "$usage" >&2; exit 2 ;;
esac

here=$(cd "$(dirname "$0")" && pwd -P)
base=$(cd "${EXAM_FOLDER:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}}" && pwd -P) || exit 2
work=$(mktemp -d "$base/exam.XXXXXX") || exit 2
trap 'chmod -R u+w "$work" 2> /dev/null; rm -rf "$work"' EXIT
trap 'exit 130' INT TERM

case $given in
  *.tgz)
    mkdir "$work/package"
    tar -xzf "$given" -C "$work/package" || exit 2
    given=$work/package/package/bin/lokma
    ;;
  */*) ;;
  *) given=$(command -v "$given") || { echo "exam: no such program" >&2; exit 2; } ;;
esac
[ -f "$given" ] && [ -x "$given" ] || { echo "exam: $given is no program that can be started" >&2; exit 2; }
LOKMA=$(cd "$(dirname "$given")" && pwd -P)/$(basename "$given")

NUMBERS=$work/numbers
: > "$NUMBERS"
export LOKMA SYSTEM NUMBERS
online=0
[ "${GITHUB_ACTIONS:-}" != true ] || online=1
export EXAM_NETWORK=${EXAM_NETWORK:-$online} EXAM_MODULES=${EXAM_MODULES:-}
export NO_COLOR=1 LANG=C.UTF-8 LC_ALL=C.UTF-8
[ "$SYSTEM" != darwin-arm64 ] || export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
unset FORCE_COLOR CLICOLOR_FORCE TZ NODE_ENV BUN_INSTALL BUN_INSTALL_CACHE_DIR BUN_RUNTIME_TRANSPILER_CACHE_PATH LOKMA_JIT CI GITHUB_ACTIONS CLAUDECODE CLAUDE_CODE_ENTRYPOINT AGENT REPL_ID

within() {
  local seconds=$1 out=$2 err=$3 ticks=0 pid
  shift 3
  set -m
  "$@" > "$out" 2> "$err" < /dev/null &
  pid=$!
  set +m
  late=
  while kill -0 "$pid" 2> /dev/null; do
    if [ "$ticks" -ge $((seconds * 10)) ]; then
      late=1
      kill -KILL -- "-$pid" 2> /dev/null
      break
    fi
    sleep 0.1
    ticks=$((ticks + 1))
  done
  wait "$pid" 2> /dev/null
  code=$?
  kill -KILL -- "-$pid" 2> /dev/null
  [ -z "$late" ] || code=124
}

content() {
  [ ! -f "$1" ] || cat "$1"
}

show() {
  head -c 6000 "$1" | sed "s|$work|<exam>|g; s/^/    /"
  echo
}

missing() {
  local need
  for need in $(content "$1/needs"); do
    case $need in
      network) [ "$EXAM_NETWORK" = 1 ] || { echo 'no network (EXAM_NETWORK=1)'; return; } ;;
      modules) [ "$EXAM_NETWORK" = 1 ] || [ -n "$EXAM_MODULES" ] || { echo 'no network (EXAM_NETWORK=1)'; return; } ;;
      compiler) command -v cc > /dev/null 2>&1 || { echo 'no C compiler'; return; } ;;
      no-localtime) [ ! -e /etc/localtime ] && [ ! -L /etc/localtime ] || { echo 'only for a system without /etc/localtime'; return; } ;;
      linux | darwin) [ "${SYSTEM%%-*}" = "$need" ] || { echo "only for $need"; return; } ;;
    esac
  done
}

wrong=0
absent=0
rows=$work/rows
: > "$rows"
notes=$work/notes
: > "$notes"

seconds_of() {
  local seconds
  seconds=$(content "$1/seconds" | grep . || echo 60)
  [ "${EXAM_SECONDS:-$seconds}" -ge "$seconds" ] || seconds=$EXAM_SECONDS
  echo "$seconds"
}

is_known() {
  local file
  for file in "$1/known.txt" "$1/known-$SYSTEM.txt" "$1/known-$SYSTEM"-*.txt; do
    [ ! -f "$file" ] || ! cmp -s "$file" "$work/answer" || return 0
  done
  return 1
}

ask() {
  local point=$1 mode=$2 from=$here/points/$1 place=$work/$2/$1 lack began
  lack=$(missing "$from")
  if [ -n "$lack" ]; then
    case $lack in
      only*) answer='does not apply' ;;
      *) answer='**not run**'; absent=$((absent + 1)) ;;
    esac
    grep -q "^$point: " "$notes" || echo "$point: $answer, $lack" >> "$notes"
    return
  fi
  mkdir -p "$work/$mode/home"
  cp -R "$from" "$place"
  rm -f "$place/expected.txt" "$place"/known*
  cd "$place" || exit 2
  export HOME=$work/$mode/home MODE=$mode
  began=$SECONDS
  if [ -f run ]; then
    within "$(seconds_of "$from")" "$work/out" "$work/err" bash ./run
  else
    within "$(seconds_of "$from")" "$work/out" "$work/err" "$LOKMA" "$(ls main.* | head -1)"
  fi
  cd "$work" || exit 2
  began=$((SECONDS - began))
  { cat "$work/out"; echo "exit $code"; } > "$work/answer"
  if [ -n "${EXAM_RECORD:-}" ]; then
    if [ -f "$from/by-hand" ]; then
      echo "by hand   $point"
    else
      cp "$work/answer" "$from/expected.txt"
      echo "recorded  $point, exit $code"
      [ ! -s "$work/err" ] || show "$work/err"
    fi
    answer=recorded
  elif [ -n "$late" ]; then
    answer="**WRONG**, stopped after its time limit ($began s)"
  elif cmp -s "$from/expected.txt" "$work/answer"; then
    answer=right
  elif is_known "$from"; then
    answer=known
    grep -q "^$point: " "$notes" || echo "$point: known difference, $(content "$from/known.md")" >> "$notes"
  else
    answer='**WRONG**'
  fi
  case $answer in
    *WRONG*)
      wrong=$((wrong + 1))
      echo "WRONG     $point ($mode), $began s. Expected (-) and answered (+):"
      [ -f "$from/expected.txt" ] || echo '    this point has no expected.txt, that is a fault of the exam'
      cat "$from/expected.txt" 2> /dev/null | diff -u - "$work/answer" | sed 1,2d > "$work/diff"
      show "$work/diff"
      echo '    errors:'
      show "$work/err"
      ;;
    right | known) echo "$answer     $point ($mode), $began s" ;;
  esac
  chmod -R u+w "$place" 2> /dev/null
  rm -rf "$place"
}

setting() {
  case $1 in
    delivered) unset LOKMA_JIT ;;
    off) export LOKMA_JIT=0 ;;
    usual) export LOKMA_JIT=40 ;;
    all) export LOKMA_JIT=1 ;;
  esac
}

jit_there() {
  within 20 "$work/out" "$work/err" "$LOKMA" -p 'process.versions.jit ?? "none"'
  if [ "$code" = 0 ]; then tail -1 "$work/out"; else echo "unknown, exit $code"; fi
}

setting delivered
jit=$(jit_there)
says=$jit
case $jit in
  on) modes='delivered off all' ;;
  off)
    modes='delivered usual all'
    says='off by default, LOKMA_JIT turns it on'
    ;;
  *) modes=delivered ;;
esac
modes=${EXAM_MODES:-$modes}
sum=$( (sha256sum "$LOKMA" 2> /dev/null || shasum -a 256 "$LOKMA") | cut -d ' ' -f 1)
if [ -n "${EXAM_SHA256:-}" ] && [ "$sum" != "$EXAM_SHA256" ]; then
  echo "exam: this is not the program that was built, its sha256 is $sum and not $EXAM_SHA256" >&2
  exit 1
fi
dead=
for mode in $modes; do
  setting "$mode"
  there=$(jit_there)
  case $mode:$there in
    delivered:* | off:off | off:none | usual:on | all:on) ;;
    *)
      dead="$dead $mode "
      echo "the setting of the JIT '$mode' does not work: $there" | tee -a "$notes"
      ;;
  esac
done
[ "$jit" != off ] || [ -z "$dead" ] || says='off, and LOKMA_JIT does not turn it on'
echo "exam of $SYSTEM on $(uname -sm), JIT: $says"

[ $# -gt 0 ] || set -- $(cd "$here/points" && ls)
for point in "$@"; do
  [ -d "$here/points/$point" ] || { echo "exam: no point $point" >&2; exit 2; }
  row="| $point"
  for mode in $modes; do
    setting "$mode"
    if [ "$mode" != delivered ] && [ -f "$here/points/$point/once" ]; then
      answer='not asked again'
    elif [ "$dead" != "${dead#* $mode }" ]; then
      answer='**not run**'
      absent=$((absent + 1))
    else
      ask "$point" "$mode"
    fi
    row="$row | $answer"
  done
  echo "$row |" >> "$rows"
done

{
  echo
  echo "## Exam of $SYSTEM"
  echo
  echo "JIT: $says. $(wc -c < "$LOKMA" | tr -d ' ') bytes, sha256 \`$sum\`, $(uname -srm)."
  echo
  header='| point'
  line='|---'
  for mode in $modes; do
    case $mode in
      delivered) header="$header | as delivered" ;;
      off) header="$header | JIT off" ;;
      usual) header="$header | JIT turned on" ;;
      all) header="$header | JIT, every function translated" ;;
    esac
    line="$line|---"
  done
  echo "$header |"
  echo "$line|"
  cat "$rows"
  echo
  sed 's/^/- /' "$notes"
  if [ -s "$NUMBERS" ]; then
    echo
    echo '| number | as delivered |'
    echo '|---|---|'
    awk -F '\t' '$1 == "delivered" { print "| " $2 " | " $3 " |" }' "$NUMBERS"
  fi
  echo
  if [ -n "${EXAM_RECORD:-}" ]; then
    echo '**Recorded, nothing was compared.**'
  elif [ "$wrong" -gt 0 ]; then
    echo "**Failed: $wrong wrong, $absent not run.**"
  elif [ "$absent" -gt 0 ]; then
    echo "**Not decided: nothing wrong, but $absent not run.**"
  else
    differ=$(grep -c '| known' "$rows")
    if [ "$differ" = 0 ]; then
      echo '**Passed: every point ran and is right.**'
    else
      echo "**Passed: every point ran, $differ of them with a known difference, the others are right.**"
    fi
  fi
} > "$work/table"
cat "$work/table"
[ -z "${GITHUB_STEP_SUMMARY:-}" ] || cat "$work/table" >> "$GITHUB_STEP_SUMMARY"
[ -z "${EXAM_RECORD:-}" ] || exit 0
[ "$wrong" = 0 ] || exit 1
[ "$absent" = 0 ] || exit 3
exit 0
