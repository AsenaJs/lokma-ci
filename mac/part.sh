#!/bin/bash
set -uo pipefail
part=$1 program=$2 stock=$3 source=$4 kept=$5
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$kept"
export BUN_ENABLE_CRASH_REPORTING=0 DO_NOT_TRACK=1 NO_COLOR=1
if [[ $part == *,* ]]; then
  bad=0
  for one in ${part//,/ }; do
    began=$SECONDS
    bash "$0" "$one" "$2" "$3" "$4" "$5/$one" || { bad=1; echo "@@ RED $one"; }
    echo "@@ $one took $((SECONDS - began)) s"
  done
  exit $bad
fi
wrong=0
is() {
  local name=$1
  shift
  if "$@"; then echo "@@ ok    $name"; else echo "@@ WRONG $name, ended with $?"; wrong=1; fi
}
within() { perl -e 'alarm shift; exec @ARGV or exit 127' "$@"; }
units() {
  LIMIT_SECONDS=900 JIT2=0 sh "$source/src/quickjs/tests/run.sh" "$@" 2>&1 | tee "$kept/units.txt"
  grep -a '^ok' "$kept/units.txt" | grep -c 'checks, 0 failures' | sed 's/$/ are right/'
  if grep -a '^FAIL  \|^skip  the JIT' "$kept/units.txt" || ! grep -a -q '^ok' "$kept/units.txt"; then wrong=1; fi
}
of() {
  case $1 in
    off) echo LOKMA_JIT=0 LOKMA_REHEARSE=0 ;;
    first) echo LOKMA_JIT2=0 LOKMA_REHEARSE=0 ;;
    each) echo LOKMA_JIT=1 LOKMA_JIT2=0 ;;
    all) echo LOKMA_JIT=1 LOKMA_INLINE=2 LOKMA_JIT2=2 LOKMA_REHEARSE=2 ;;
    delivered) echo LOKMA_NIX=1 ;;
  esac
}
three() {
  local name=$1 seconds=$2 way
  shift 2
  for way in ${WAYS:-off first delivered each all}; do
    env $(of $way) perl -e 'alarm shift; exec @ARGV or exit 127' "$seconds" "$@" > "$kept/$name.$way" 2> "$kept/$name.$way.err"
    echo "ended with $?" >> "$kept/$name.$way"
    tail -1 "$kept/$name.$way.err" | cut -c1-600
    [ $way = off ] || is "$name, $way as off" diff "$kept/$name.off" "$kept/$name.$way"
    is "$name, $way ends well" grep -q '^ended with 0$' "$kept/$name.$way"
  done
  head -20 "$kept/$name.off"
}
case $part in
  units-*)
    IFS=- read -r _ share shares <<< "$part"
    names=$(python3 "$here/../patch/split.py" "$source/src/quickjs/tests" "$here/../patch/took.tsv" "$shares" "$share" | tr '\n' + | sed 's/+$//')
    units ${names//+/ }
    ;;
  random)
    PATH=$(dirname "$stock"):$PATH is run.ts "$stock" "$source/src/quickjs/tests/jit/run.ts" "$program" "${PROGRAMS:-4000}"
    ;;
  attacks-*)
    IFS=- read -r _ share shares <<< "$part"
    is attacks python3 "$here/attacks.py" "$program" "$stock" "$here/rows.txt" "$kept/attacks" "$share/$shares"
    ;;
  before)
    is before python3 "$here/before/run.py" --old "$program" --new "$program" --stock "$stock" -j 3 --out "$kept/before.tsv" --details "$kept/before"
    is 'nothing is worse with the JIT' test "$(grep -c REGRESSION "$kept/before.tsv")" = 0
    cut -f 1-3 "$kept/before.tsv" | grep -v 'ok$' | grep 'REGRESSION\|changed\|fixed'
    ;;
  life)
    sw_vers 2> /dev/null; sysctl -n machdep.cpu.brand_string 2> /dev/null
    three families 240 "$program" "$here/programs/families.mjs"
    three load 90 "$program" "$here/programs/load.mjs" 30
    "$program" build --compile --minify --bytecode --format=esm "$here/programs/load.mjs" --outfile "$kept/two" > /dev/null || wrong=1
    three load-compiled 60 "$kept/two" 10
    rm -f "$kept/one" "$kept/two"
    ;;
  stuck)
    for form in "32 0 none" "0 3 none" "0 3 all" "0 1 all" "4 1 some" "32 3 none" "32 3 some"; do
      for who in lokma-off lokma stock; do
        which=$program
        [ $who != stock ] || which=$stock
        way=delivered
        [ $who != lokma-off ] || way=off
        code=0
        said=$(env $(of $way) SAMPLE="$kept/${form// /-}.$who.sample" perl -e 'alarm shift; exec @ARGV or exit 127' 40 "$which" "$here/programs/stuck.mjs" 5 $form 2>&1) || code=$?
        echo "| $form | $who | $code | $(echo "$said" | tail -3 | tr '\n' ' ' | cut -c1-700) |"
        [ $code = 0 ] || [ $who = stock ] || wrong=1
      done
    done
    ;;
  orders)
    cd "$here/orders" || exit 2
    "$program" build --compile --bytecode --format=esm ports.ts w.ts --outfile "$kept/ports" > /dev/null || wrong=1
    for turn in $(seq 80); do
      for way in off delivered; do
        for file in import.ts ports.ts; do env $(of $way) "$program" $file 2>&1 | tr '\n' '~' | sed "s/^/$file, $way: /"; echo; done
        env $(of $way) "$kept/ports" 2>&1 | tr '\n' '~' | sed "s/^/ports as a program, $way: /"; echo
      done
      for file in import.ts ports.ts; do "$stock" $file 2>&1 | tr '\n' '~' | sed "s/^/$file, stock: /"; echo; done
    done > "$kept/orders.txt"
    sort "$kept/orders.txt" | uniq -c | cut -c1-200
    rm -f "$kept/ports"
    ;;
  plans)
    cc -O1 -o "$kept/clock" "$here/plans/clock.c" && "$kept/clock"
    rm -f "$kept/clock"
    is 'rehearsed calls' python3 "$here/plans/turns.py" "$program" "$here/plans" 8
    ;;
  zones)
    say='const d = new Date(2024, 0, 1); console.log(d.getTimezoneOffset(), new Date(2024, 6, 1).getTimezoneOffset(), Intl.DateTimeFormat().resolvedOptions().timeZone)'
    for zone in America/New_York america/new_york AMERICA/NEW_YORK Nowhere/City europe/paris Etc/utc; do
      for who in "$program" "$stock"; do echo "| $zone | $([ "$who" = "$stock" ] && echo stock || echo lokma) | $(TZ=$zone "$who" -e "$say" 2>&1 | tr '\n' ' ') | $("$who" -e "process.env.TZ = '$zone'; $say" 2>&1 | tr '\n' ' ') |"; done
    done
    ;;
  ffi)
    cc -shared -fPIC -O1 -o "$kept/many.dylib" "$here/ffi/many.c" || wrong=1
    for who in "$program" "$stock"; do echo "== $([ "$who" = "$stock" ] && echo the stock bun || echo lokma)"; "$who" "$here/ffi/many.mjs" "$kept/many.dylib" 2>&1 | cut -c1-240; done
    ;;
  tests-ffi) FILES=test/js/bun/ffi is 'tests of bun:ffi' bash "$here/suite.sh" 0 1 "$program" "$stock" "$kept" ;;
  look)
    LOOK=$(cat "$here/look.txt") FILES=test/js/bun/ffi bash "$here/suite.sh" 0 1 "$program" "$stock" "$kept"
    ;;
  orphans)
    AGAIN='test/cli/run/no-orphans.test.ts|daemon .no Bun in chain. is reaped' TURNS=40 FILES=test/js/bun/ffi bash "$here/suite.sh" 0 1 "$program" "$stock" "$kept"
    ;;
  router) EXTRA=router.sh FILES=test/js/bun/ffi bash "$here/suite.sh" 0 1 "$program" "$stock" "$kept" ;;
  router-again) EXTRA=again.sh FILES=test/js/bun/ffi bash "$here/suite.sh" 0 1 "$program" "$stock" "$kept" ;;
  orphans-whole)
    AGAIN='test/cli/run/no-orphans.test.ts|.' TURNS=40 FILES=test/js/bun/ffi bash "$here/suite.sh" 0 1 "$program" "$stock" "$kept"
    grep -h '^(fail)' "$kept"/turn.*.* | sed 's/ \[.*//' | sort | uniq -c
    grep -l '^(fail)' "$kept"/turn.*.* | sed 's/.*\.//' | sort | uniq -c
    ;;
  bodies) bash "$here/bodies/run.sh" "$program" "$stock" "$kept" ;;
  bodies-turns) bash "$here/bodies/turns.sh" "$program" "$stock" "$kept" ;;
  bodies-same) TURNS=${TURNS:-12} bash "$here/bodies/same.sh" "$program" "$stock" "$kept"; bash "$here/bodies/turns.sh" "$program" "$stock" "$kept" ;;
  tinycc)
    commit=$(sed -n 's/^const TINYCC_COMMIT = "\([0-9a-f]*\)";/\1/p' "$source/scripts/build/deps/tinycc.ts")
    sum=$(sed -n 's/^const TINYCC_SHA256 = "\([0-9a-f]*\)";/\1/p' "$source/scripts/build/deps/tinycc.ts")
    git -C "$source" sparse-checkout add /patches/tinycc/
    curl -sSfL --retry 3 -o tinycc.tar.gz "https://github.com/oven-sh/tinycc/archive/$commit.tar.gz" && tar -xzf tinycc.tar.gz || exit 1
    found=$(cd "tinycc-$commit" && find . -type f | sed 's|^\./||' | LC_ALL=C sort | tr '\n' '\0' | xargs -0 shasum -a 256 | shasum -a 256 | cut -d' ' -f1)
    [ -n "$sum" ] && [ "$found" = "$sum" ] || { echo "the files of TinyCC are $found, pinned are $sum"; exit 1; }
    is 'arguments on the stack' bash "$here/ffi/tinycc.sh" "$PWD/tinycc-$commit" "$kept/tinycc" "$source/patches/tinycc"
    ;;
  numbers)
    cat > "$kept/hello.js" <<< 'console.log("hello")'
    cat > "$kept/rest.mjs" <<< 'using s = Bun.serve({ port: 0, fetch: r => Response.json({ path: new URL(r.url).pathname }) }); for (let i = 0; i < 300; i++) await Promise.all(Array.from({ length: 50 }, async (_, n) => (await fetch(`${s.url}${i}/${n}`)).json())); await Bun.sleep(1500); console.log(Math.round(process.memoryUsage().rss / 1024)); process.exit(0)'
    is numbers python3 "$here/prices.py" "$program" "$kept"
    ;;
  asks) bash "$here/../probe/mac-rights.sh" "$here/../probe/mac-rights.c" ;;
  jit) units jit jit_threads ;;
  walks-*)
    (cd "$here/../.." && [ -d walks-source ] || bash ci/patch/source.sh "${part#walks-}" walks-source) || wrong=1
    from=$(cd "$here/../../walks-source" && pwd) upstream=$here/../../quickjs-ng work=$(mktemp -d)
    [ -d "$upstream" ] || { git init -q "$upstream" && git -C "$upstream" fetch -q --depth 1 https://github.com/quickjs-ng/quickjs.git 664effea99bd2d0dcb22e7359e10c724dedf10f3 && git -C "$upstream" checkout -q FETCH_HEAD; } || wrong=1
    mkdir "$work/engine"
    cp -R "$upstream"/*.[ch] "$upstream/gen" "$work/engine/"
    cp "$from"/src/quickjs/engine/*.[ch] "$work/engine/"
    for folder in jit jit2 wasm plans; do [ ! -d "$from/src/quickjs/$folder" ] || cp -R "$from/src/quickjs/$folder" "$work/$folder"; done
    printf '%s\n' 'globalThis.process ??= { argv: ["", "", ...scriptArgs.slice(-2)], env: {}, exit(n) { std.exit(n); }, version: "", versions: {}, on() {}, stdout: { write: s => std.out.puts(s) } };' > "$work/before.js"
    is 'the walks are counted' python3 "$here/count-walks.py" "$work/jit2"
    export WALKS_TO=$kept/walks-counted.txt
    is 'the shell is built' bash -c 'cd "$1/engine" && clang -O2 -g1 -fno-omit-frame-pointer -std=gnu17 -D_GNU_SOURCE -funsigned-char -w -DJ2_HAS_WRITER -DQUICKJS_NG_BUILD -DLOKMA_JIT -DJS_KEEPS_SHAPES=true -DB2_VERIFIES -DJ2_SHOWS -DJ2_ASKS -DT2_ASKS_HELD -I. -o ../ask qjs.c gen/repl.c gen/standalone.c quickjs.c quickjs-libc.c libregexp.c libunicode.c dtoa.c -lm -lpthread' _ "$work"
    tests=$from/src/quickjs/tests/jit
    LOKMA_JIT=1 LOKMA_INLINE=2 LOKMA_JIT2=2 LOKMA_JIT2_LOG=$kept/walked.log within 300 "$work/ask" --std -I "$work/before.js" "$tests/walked.js" > "$kept/walked.txt" 2>&1
    is 'walked.js' grep -q -x 'every walk finds its names' "$kept/walked.txt"
    is 'functions are compiled' grep -a -q '^code' "$kept/walked.log"
    for first in $(seq 0 50 950); do
      LOKMA_JIT=0 within 120 "$work/ask" --std -I "$work/before.js" "$tests/walks.js" $first 50 > "$kept/walks.$first.0" 2>&1
      LOKMA_JIT=1 LOKMA_INLINE=2 LOKMA_JIT2=2 within 120 "$work/ask" --std -I "$work/before.js" "$tests/walks.js" $first 50 > "$kept/walks.$first.2" 2>&1
      is "walks.js $first, $(wc -l < "$kept/walks.$first.0" | tr -d ' ') lines" cmp "$kept/walks.$first.0" "$kept/walks.$first.2"
    done
    unset WALKS_TO
    is 'the short way was taken' grep -q '^short' "$kept/walks-counted.txt"
    echo "@@ counted: $(sort -k1,1 -k2,2n "$kept/walks-counted.txt" | awk '{ most[$1] = $2 } END { for (what in most) printf "%s %s  ", what, most[what] }')"
    sed -i.before 's/time=280/time=1500/' "$from/src/quickjs/tests/run.sh"
    LIMIT_SECONDS=1200 JIT2=only sh "$from/src/quickjs/tests/run.sh" jit 2>&1 | tee "$kept/unit.txt"
    grep -a -q '^ok    jit (asan_jit2)' "$kept/unit.txt" || wrong=1
    ;;
  named-*) names=${part#named-}; units ${names//+/ } ;;
  exam-plans) is 'exam with every call rehearsed' env -u RUN LOKMA_REHEARSE=2 EXAM_NETWORK=1 bash "$here/../exam/run.sh" "$program" "$([ "$(uname -s)" = Darwin ] && echo macos-arm64 || echo linux-arm64)" ;;
  plans262)
    upstream=$here/../../quickjs-ng work=$(mktemp -d)
    [ -d "$upstream" ] || { git init -q "$upstream" && git -C "$upstream" fetch -q --depth 1 https://github.com/quickjs-ng/quickjs.git 664effea99bd2d0dcb22e7359e10c724dedf10f3 && git -C "$upstream" checkout -q FETCH_HEAD; } || wrong=1
    upstream=$(cd "$upstream" && pwd)
    [ -f "$upstream/test262/README.md" ] || { sum=$(git -C "$upstream" ls-tree HEAD test262 | awk '{ print $3 }') && rmdir "$upstream/test262" 2> /dev/null; git init -q "$upstream/test262" && git -C "$upstream/test262" fetch -q --depth 1 https://github.com/tc39/test262.git "$sum" && git -C "$upstream/test262" checkout -q FETCH_HEAD; } || wrong=1
    mkdir "$work/engine"
    cp -R "$upstream"/*.[ch] "$upstream/gen" "$work/engine/"
    cp "$source"/src/quickjs/engine/*.[ch] "$work/engine/"
    for folder in jit jit2 wasm plans; do cp -R "$source/src/quickjs/$folder" "$work/$folder"; done
    is 'run-test262 is built' bash -c 'cd "$1/engine" && clang -O2 -std=gnu17 -D_GNU_SOURCE -funsigned-char -w -DQUICKJS_NG_BUILD -DLOKMA_JIT -DLOKMA_PLANS -DP_IS_ON=1 -DJS_KEEPS_SHAPES=true -I. -o ../run run-test262.c quickjs.c quickjs-libc.c libregexp.c libunicode.c dtoa.c -lm -lpthread' _ "$work"
    for way in 0 2; do
      for jit in 0 1; do
        (cd "$upstream" && LOKMA_JIT=$jit LOKMA_REHEARSE=$way "$work/run" -m -c test262.conf -t "$(getconf _NPROCESSORS_ONLN)" -a) > "$kept/262.$way.$jit.log" 2> "$kept/262.$way.$jit.err"
        cat "$kept/262.$way.$jit.err" >> "$kept/262.$way.$jit.log"
        grep -a '^test.*js:' "$kept/262.$way.$jit.log" | sort > "$kept/262.$way.$jit.rows"
        echo "@@ LOKMA_REHEARSE=$way LOKMA_JIT=$jit: $(grep -a -o 'Result: [0-9]*/[0-9]* errors' "$kept/262.$way.$jit.log" | tail -1)"
        grep -a -q 'Result: ' "$kept/262.$way.$jit.log" || wrong=1
        is "test262 the same as without both" cmp "$kept/262.0.0.rows" "$kept/262.$way.$jit.rows"
        gzip -f "$kept/262.$way.$jit.log"
      done
    done
    ;;
  exam) is exam env -u RUN bash -c 'cd "$1" && bash ci/release/exam.sh macos-arm64' _ "$(cd "$here/../.." && pwd)" ;;
  rights) is rights bash "$here/rights.sh" "$program" "$source" ;;
  suite-*)
    IFS=- read -r _ share shares slice <<< "$part"
    is suite env SLICE="$slice" bash "$here/suite.sh" "$share" "$shares" "$program" "$stock" "$kept"
    ;;
  speed) is speed bash "$here/speed.sh" "$program" "$source" "$stock" ;;
  *) echo "no part $part"; exit 2 ;;
esac
echo "@@ end of $part: $([ $wrong = 0 ] && echo right || echo WRONG)"
exit $wrong
