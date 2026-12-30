#!/usr/bin/env bash
set -uo pipefail

lokma=${1:?the path of lokma}
work=$(mktemp -d)
cd "$work" || exit 1
wrong=0

cat > hello.js <<'T'
console.log("hello");
T
cat > server.ts <<'T'
const server = Bun.serve({ port: 0, fetch: () => new Response("served") });
console.log(await (await fetch(server.url)).text());
await server.stop(true);
T
cat > answers.js <<'T'
const server = Bun.serve({ port: 0, async fetch(request) { const url = new URL(request.url); if (url.pathname === "/json") return Response.json({ a: 1 }); return new Response("hello"); } });
console.log(await (await fetch(server.url)).text());
await server.stop(true);
T
cat > files.mjs <<'T'
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
writeFileSync("kept.txt", "kept");
console.log(readFileSync("kept.txt", "utf8"), createHash("sha256").update("a").digest("hex").slice(0, 8), gunzipSync(gzipSync("zipped")).toString());
rmSync("kept.txt");
T

try() {
  local program=$1 what=$2 setting=$3 wanted=$4 file=${1%.*}-$2 code=0 said
  shift 4
  said=$(env ${setting:+"LOKMA_CUT=$setting"} perl -e 'alarm 120; exec @ARGV' "$lokma" build --compile "$@" "$program" --outfile "$file" 2>&1) || code=$?
  if [ "$code" != 0 ]; then
    echo "WRONG   $program $what does not build, code $code: $said"
    wrong=1
    return
  fi
  codesign --verify --strict "$file" || { echo "WRONG   the signature of $file"; wrong=1; }
  said=$(perl -e 'alarm 30; exec @ARGV' "./$file" 2>&1) || code=$?
  if [ "$code" = 0 ] && [ "$said" = "$wanted" ]; then
    echo "ok      $program $what: $(stat -f %z "$file") bytes"
  else
    echo "WRONG   $program $what: code $code, $(stat -f %z "$file") bytes: $said"
    wrong=1
  fi
}

for one in "hello.js|hello" "server.ts|served" "answers.js|hello" "files.mjs|kept ca978112 zipped"; do
  program=${one%%|*} wanted=${one#*|}
  try "$program" plain "" "$wanted"
  try "$program" uncut "" "$wanted" --sealed --no-cut
  try "$program" linked linked "$wanted" --sealed
  try "$program" mixed 7 "$wanted" --sealed
  try "$program" sealed "" "$wanted" --sealed
done
if [ "$wrong" != 0 ]; then
  sleep 5
  for report in "$HOME"/Library/Logs/DiagnosticReports/*.ips; do
    [ -f "$report" ] || continue
    echo "== $report"
    python3 -I - "$report" <<'P'
import json, sys
text = open(sys.argv[1]).read().split("\n", 1)
report = json.loads(text[1])
print(report.get("procName"), report.get("exception"), report.get("termination"), report.get("asi"))
images = report.get("usedImages", [])
thread = report["threads"][report.get("faultingThread", 0)]
print({name: hex(value["value"]) for name, value in thread.get("threadState", {}).items() if isinstance(value, dict) and "value" in value})
for frame in thread.get("frames", [])[:24]:
    image = images[frame["imageIndex"]] if "imageIndex" in frame else {}
    print(image.get("name"), hex(0x100000000 + frame["imageOffset"]), frame.get("symbol"))
P
  done
fi
exit "$wrong"
