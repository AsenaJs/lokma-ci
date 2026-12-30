#!/bin/bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
program=$1 source=$2 stock=$3
work=$(mktemp -d)
cp -R "$here/../patch" "$work/patch"
echo 'drizzle-orm 0.41.0 sha512-7A4ZxhHk9gdlXmTdPj/lREtP+3u8KvZ4yEN6MYVxBzZGex5Wtdc+CWSbu7btgF6TB0N+MNPrvW7RKBbxJchs/Q==' >> "$work/patch/whole/packages.txt"
sed -e 's/"LOKMA_JIT2": str(second)}/**({"LOKMA_JIT": "0", "LOKMA_REHEARSE": "0"} if second == 0 else {"LOKMA_JIT2": "0", "LOKMA_REHEARSE": "0"} if os.environ.get("ALONE") else {})}/' -e 's/LOKMA_JIT2_LOG/LOKMA_JIT_LOG/' -e 's/first JIT, s | second compiler, s/JIT off, s | JIT on, s/' \
  -e 's/code = \[int(row\[5\]).*$/code = [int(row[3]) for row in (line.split("\\t") for line in open(log)) if len(row) > 6] if os.path.exists(log) else []/' \
  -e 's/^PROGRAMS = {/PROGRAMS = {\n    "Drizzle server": (["drizzle.mjs", "6000"], 0, rb"requests a second", 1),/' \
  -e 's/said = ended.stdout + ended.stderr/said = ended.stdout + ended.stderr\n    if "drizzle.mjs" in arguments: rate.append((second, int(said.split(b" requests")[0].split()[-1]))); shown = ended.stdout\n    else: shown = said/' \
  -e 's/hashlib.sha256(said)/hashlib.sha256(shown)/; s/{len(said)}"/{len(shown)}"/' -e 's/^wrap = /rate = []\nwrap = /' \
  -e 's/^sys.exit(wrong)/print("Drizzle, requests a second, middle: off", statistics.median(n for s, n in rate if s == 0), "on", statistics.median(n for s, n in rate if s == 1))\nsys.exit(wrong)/' "$here/../patch/whole/measure.py" > "$work/patch/whole/measure.py"
sed -i.before 's|^cp "$here"/whole/react.jsx|cp "$DRIZZLE" "$work/project/"\n&|' "$work/patch/whole.sh"
grep -n 'LOKMA_JIT' "$work/patch/whole/measure.py"
export DRIZZLE=$here/programs/drizzle.mjs
echo "--- off against delivered"
bash "$work/patch/whole.sh" "$program" "$source" 7
echo "--- off against the first JIT alone"
ALONE=1 bash "$work/patch/whole.sh" "$program" "$source" 5
