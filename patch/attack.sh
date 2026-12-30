#!/usr/bin/env bash
set -uo pipefail
[ $# = 3 ] || { echo 'usage: patch/attack.sh <program> <parts> <part, from 0>   the scripts of attacks/ in one program, everything translated at once: the first JIT alone against the second compiler
  What differs runs a second time, and only lines count on which the first JIT agrees with itself: times and megabytes go' >&2; exit 2; }
export program=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
cd "$(dirname "$0")/.."
export out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
within() {
  if [ "$(uname -s)" = Linux ] && [ -n "${GITHUB_ACTIONS:-}" ]; then
    sudo -E systemd-run --quiet --scope -p MemoryMax=3G -p MemorySwapMax=0 --uid="$(id -u)" --gid="$(id -g)" env "PATH=$PATH" "HOME=$HOME" timeout 90 "$@"
  elif command -v limited > /dev/null; then
    limited run "$@"
  else
    timeout 90 "$@"
  fi
}
run() { within env LOKMA_JIT=1 LOKMA_INLINE=2 LOKMA_JIT2="$1" "$program" "attacks/$2" 2>&1 < /dev/null | sed -E 's/\(node:[0-9]+\)/(node)/' > "$out/$2.$3"; echo "ended with ${PIPESTATUS[0]}" >> "$out/$2.$3"; }
one() {
  run 0 "$1" a
  run 2 "$1" b
  if cmp -s "$out/$1.a" "$out/$1.b"; then echo "same $1, $(wc -l < "$out/$1.a" | tr -d ' ') lines, $(tail -1 "$out/$1.a")"; return; fi
  run 0 "$1" c
  run 2 "$1" d
  python3 - "$1" <<'END'
import os, sys
name = sys.argv[1]
a, b, c, d = (open(f"{os.environ['out']}/{name}.{x}", errors="replace").read().split("\n") for x in "abcd")
fixed = {line for line in a if line in set(c)}
lost = [line for line in a if line in fixed and line not in set(b) and line not in set(d)]
new = [line for line in b if line in set(d) and line not in set(a) and line not in set(c)]
kind = "OTHER" if lost else "changing"
print(f"{kind} {name}: {a[-2]}, {b[-2]}, {c[-2]}, {d[-2]}")
if lost or new:
    for line in lost[:16]: print("    <", line[:300])
    for line in new[:16]: print("    >", line[:300])
    if not new:
        for side, lines in ((">b", b), (">d", d)):
            for line in [line for line in lines if line not in set(a)][:8]: print("   ", side, line[:300])
END
}
export -f within run one
LOKMA_JIT=1 LOKMA_INLINE=2 LOKMA_JIT2=2 LOKMA_JIT2_LOG=$out/compiled "$program" -e 'const l = [1, 2, 3]; function f() { let s = 0; for (let i = 0; i < 3; i++) s += l[i]; return s; } for (let i = 0; i < 99; i++) f();'
grep -a -q '^code' "$out/compiled" || { echo 'nothing was compiled, both sides would be the same'; exit 1; }
ls attacks | grep -E '\.m?js$' | awk -v parts="$2" -v part="$3" 'NR % parts == part' > "$out/list"
threads=$(getconf _NPROCESSORS_ONLN)
xargs -P "$(((threads + 1) / 2))" -I{} bash -c 'one {}' < "$out/list" > "$out/said"
grep -E -v '^same' "$out/said"
grep '^same' "$out/said" | grep -v 'ended with 0' | head -40
echo "@@ $(wc -l < "$out/list" | tr -d ' ') scripts: $(grep -c '^same' "$out/said") the same, $(grep -c '^changing' "$out/said") say something else each time, $(grep -c '^OTHER' "$out/said") differ"
[ "$(grep -c -E '^(same|changing|OTHER)' "$out/said")" = "$(wc -l < "$out/list" | tr -d ' ')" ] || { echo 'some have said nothing'; exit 1; }
! grep -q '^OTHER' "$out/said"
