#!/usr/bin/env bash
set -uo pipefail
[ $# = 1 ] || { echo 'usage: patch/depth.sh <source of lokma>
  how deep a function can call itself through the host in the unit promise, before the stack of the engine is full, in all five ways: the depth, the limit and the text of the error' >&2; exit 2; }
source=$(cd "$1" && pwd)
commit=$(git -C "$source" rev-parse HEAD)
tests=$source/src/quickjs/tests
sed -i.before 's/timeout 60 /timeout 600 /' "$tests/run.sh"
python3 - "$tests/promise.c" <<'P'
import sys
path = sys.argv[1]
lines = open(path).read().split("\n")
at = [index for index, line in enumerate(lines) if "callAgain(down)" in line and "CHECK(" in line]
if len(at) != 1:
    sys.exit("the check is not where it was")
script = "(() => { let depth = 0; const down = () => { depth++; callAgain(down) }; try { down(); return 'no error, depth ' + depth } catch (e) { return 'depth ' + depth + ', ' + (e instanceof Error ? 'an Error' : 'NOT an Error') + ': ' + String(e) } })()"
lines[at[0]] = f'''    {{
        const char *script = "{script}";
        JSValue said = JS_Eval(ctx, script, strlen(script), "depth.js", JS_EVAL_TYPE_GLOBAL);
        const char *words = JS_ToCString(ctx, said);
        fprintf(stderr, "DEPTH %s, limit %zu KB\\n", words ? words : "nothing", (size_t)rt->stack_size / 1024);
        JS_FreeCString(ctx, words);
        JS_FreeValue(ctx, said);
        CHECK(!"DEPTH was said");
    }}'''
open(path, "w").write("\n".join(lines))
P
[ $? = 0 ] || exit 1
for how in --quick ''; do
  sh "$tests/run.sh" $how promise 2>&1 | grep -a -E '^FAIL +promise \(|^DEPTH|error:' | paste -d' ' - - | sed "s/^/@@ $commit $(uname -sm | tr ' ' '-') /"
done
