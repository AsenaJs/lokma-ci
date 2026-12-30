#!/usr/bin/env bash
set -uo pipefail
[ $# = 1 ] || { echo 'usage: patch/deep.sh <program>   functions of the engine on a list that is nested a million deep, one after the other with the time of each, with both compilers, with the first alone and without the JIT; 300 seconds for each' >&2; exit 2; }
work=$(mktemp -d)
cat > "$work/deep.mjs" <<'END'
const a = []; let c = a; for (let i = 0; i < 1e6; i++) c = c[0] = [];
const all = { json: () => JSON.stringify(a), String: () => String(a), flat: () => a.flat(Infinity), clone: () => structuredClone(a), inspect: () => Bun.inspect(a).length, equals: () => Bun.deepEquals(a, a) };
const began = performance.now();
let said; try { said = "ok " + typeof all[process.argv[2]](); } catch (e) { said = e.name; }
console.log(`${process.argv[2]}: ${said}, ${((performance.now() - began) / 1000).toFixed(1)} s`);
END
wrong=0
for set in "LOKMA_JIT2=1" "LOKMA_JIT2=0" "LOKMA_JIT=0"; do
  for name in json String flat clone inspect equals; do
    began=$SECONDS
    said=$(timeout 300 env "$set" "$1" "$work/deep.mjs" $name 2>&1); ended=$?
    echo "$set ${said:-$name: nothing}, ended with $ended after $((SECONDS - began)) s"
    [ $ended = 0 ] || wrong=1
  done
done
for name in json String flat clone inspect equals; do
  command -v bun > /dev/null && echo "stock bun $(timeout 300 bun "$work/deep.mjs" $name 2>&1 | tail -1)"
done
exit $wrong
