#!/usr/bin/env bash
set -uo pipefail
[ $# = 3 ] || { echo 'usage: patch/reloads.sh <program> <source of lokma> <starts>   what a server that is reloaded takes more, as test/js/bun/websocket/websocket-server-reload-leak.test.ts measures it, on a machine that is busy: three programs for each processor at the same time
  with the first JIT alone and with the second compiler; both figures, that of the test and the exact one of smaps_rollup. The test allows 2.5 MB' >&2; exit 2; }
export program=$1
work=$(mktemp -d)
export work
git -C "$2" show HEAD:test/js/bun/websocket/websocket-server-reload-context-fixture.ts > "$work/reload.ts"
python3 - "$work/reload.ts" <<'END'
import sys
text = open(sys.argv[1]).read()
exact = 'const exact = () => Number(/^Rss:\\s+(\\d+)/m.exec(require("node:fs").readFileSync("/proc/self/smaps_rollup", "latin1"))![1]) * 1024;\n'
for old, new in (("const baseline = rss();", "const baseline = rss(), first = exact();"), ("const final = rss();", "const final = rss(), last = exact();"), ("  JSON.stringify({", "  `${((final - baseline) / 1048576).toFixed(2)} ${((last - first) / 1048576).toFixed(2)}`, JSON.stringify({")):
    assert text.count(old) == 1, old
    text = text.replace(old, new)
open(sys.argv[1], "w").write(exact + text)
END
one() { said=$(LOKMA_JIT2=$1 "$program" "$work/reload.ts" 2>&1) || said="failed $said"; echo "$1 ${said%%\{*}"; }
export -f one
for ((i = 0; i < $3; i++)); do echo 0; echo 1; done | xargs -P "$((3 * $(getconf _NPROCESSORS_ONLN)))" -I{} bash -c 'one {}' > "$work/said"
python3 - "$work/said" <<'END'
import sys
rows = [line.split() for line in open(sys.argv[1])]
for second in "01":
    mine = [r for r in rows if r[0] == second]
    good = [r for r in mine if len(r) == 3 and r[1] != "failed"]
    for at, name in ((1, "as the test reads it"), (2, "exact")):
        v = sorted(float(r[at]) for r in good)
        print(f"LOKMA_JIT2={second}, {name}: {len(v)} starts, middle {v[len(v) // 2]}, least {v[0]}, most {v[-5:]}, {sum(x >= 2.5 for x in v)} at 2.5 MB or more")
    if len(good) != len(mine): print(f"LOKMA_JIT2={second}: {len(mine) - len(good)} have failed, {[r for r in mine if r not in good][:2]}")
END
