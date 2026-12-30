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
cat > builds.ts <<'T'
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
const folder = mkdtempSync(tmpdir() + "/builds-");
writeFileSync(folder + "/in.ts", "export const a: number = 1; console.log(a);");
const build = (Bun as any)[["bu", "ild"].join("")];
const plugin = { name: "p", setup(b: any) { b.onLoad({ filter: /in\.ts$/ }, () => ({ contents: "console.log(12345678901)", loader: "js" })); } };
const ways = [{}, { target: "bun", minify: true, sourcemap: "inline" }, { target: "node", format: "cjs" }, { target: "bun", bytecode: true }, { plugins: [plugin] }, { outdir: folder + "/out" }, { reactCompiler: true, external: ["*"] }];
const said = [];
for (const way of ways) {
  const made = await build({ entrypoints: [folder + "/in.ts"], throw: false, ...way });
  said.push(made.success && (await made.outputs[0].text()).length > 10);
}
rmSync(folder, { recursive: true });
console.log(said.join(" "));
T
cat > preload.ts <<'T'
const worker = new Worker("./main.ts", { preload: "./first.ts" });
worker.onmessage = event => {
  console.log(event.data);
  worker.terminate();
};
worker.onerror = event => console.log("error: " + event.message);
T
echo 'postMessage((globalThis as any).first ?? "nothing was loaded");' > main.ts
echo '(globalThis as any).first = "loaded first";' > first.ts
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
  said=$(env ${setting:+"LOKMA_CUT=$setting"} perl -e 'alarm 120; exec @ARGV' "$lokma" build --compile "$@" "$program" $more --outfile "$file" 2>&1) || code=$?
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

for one in "hello.js|hello" "server.ts|served" "answers.js|hello" "files.mjs|kept ca978112 zipped" "builds.ts|true true true true true true true" "preload.ts|loaded first"; do
  program=${one%%|*} wanted=${one#*|} more=
  [ "$program" != preload.ts ] || more="./main.ts ./first.ts"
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
