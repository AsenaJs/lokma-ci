#!/usr/bin/env bash
set -euo pipefail

root=${GITHUB_WORKSPACE:-$PWD}
source=$root/lokma
kept=$root/kept
tools=$kept/tools
out=$root/out
build=$source/build/release

build_there() {
  [ "$(uname -s)" = Darwin ] || { echo "macOS is built on a Mac, with the SDK of its own Xcode: nothing is downloaded from Apple" >&2; exit 1; }
  set -a
  . "$root/pins.sh"
  set +a
  export PATH="$tools/bun:$tools/llvm/bin:$tools/cargo/bin:$PATH"
  export CARGO_HOME=$tools/cargo RUSTUP_HOME=$tools/rustup RUSTUP_TOOLCHAIN=$RUST_CHANNEL
  export BUN_TOOLCHAIN_LLVM=$tools/llvm BUN_INSTALL_CACHE_DIR=$kept/npm
  export BUN_ENABLE_CRASH_REPORTING=0 DO_NOT_TRACK=1
  cd "$source"
  GITHUB_SHA=$(git rev-parse HEAD)
  export GITHUB_SHA
  local code=0
  bun scripts/build.ts --profile=release --engine=quickjs --os=darwin --arch=aarch64 \
    --lto=off --trimmable=off --code-tools=on --build-type=MinSizeRel \
    --cacheDir="$kept/downloads" "-j${JOBS:-4}" --build-dir="$build" --timings || code=$?
  if [ -f "$build/missing-functions.tsv" ]; then
    echo "functions without a counterpart: $(wc -l < "$build/missing-functions.tsv")"
    cat "$build/missing-functions.tsv"
  fi
  [ "$code" = 0 ] || exit "$code"
  mkdir -p "$out"
  cp "$build/bun" "$out/lokma"
  stat -c '%s bytes' "$out/lokma"
  sha256sum "$out/lokma"
  llvm-otool -L "$out/lokma"
  llvm-otool -l "$out/lokma" > "$root/commands.txt"
  grep -A 4 LC_BUILD_VERSION "$root/commands.txt"
  grep -q LC_CODE_SIGNATURE "$root/commands.txt" || { echo "not signed" >&2; exit 1; }
  llvm-otool -hv "$out/lokma" | grep -q ARM64 || { echo "not for arm64" >&2; exit 1; }
}

failed=0

try() {
  local name=$1 wanted=$2 seconds=$3 got code=0
  shift 3
  got=$(perl -e 'alarm shift; exec @ARGV or exit 127' "$seconds" "$@" 2>&1) || code=$?
  if [ "$code" = 0 ] && [[ $got == *"$wanted"* ]]; then
    echo "ok      $name"
  else
    failed=$((failed + 1))
    echo "WRONG   $name: code $code"
    echo "$got" | head -n 30
  fi
}

proof() {
  local lokma=$1 work
  work=$(mktemp -d)
  sw_vers
  uname -m
  cd "$work"
  printf 'console.log("hello", 6 * 7);\n' > hello.js
  cat > serve.ts <<'T'
const server = Bun.serve({ port: 0, fetch: () => new Response("served") });
console.log(await (await fetch(server.url)).text(), Math.hypot(3, 4), process.platform, process.arch);
server.stop(true);
T
  cat > languages.ts <<'T'
const day = new Date(Date.UTC(2026, 11, 24, 12));
console.log(
  day.toLocaleDateString("tr-TR", { month: "long", day: "numeric", timeZone: "Europe/Istanbul" }),
  day.toLocaleTimeString("de-DE", { timeZone: "Asia/Tokyo" }),
  new Intl.NumberFormat("en-IN").format(1234567.5),
  ["z", "ä", "a"].sort(new Intl.Collator("de").compare).join(""),
);
T
  cat > load.ts <<'T'
function count(n: number): number {
  let sum = 0;
  for (let i = 0; i < n; i++) sum = (sum * 31 + i) % 1000003;
  return sum;
}
const start = performance.now();
console.log("load", count(20_000_000));
console.error(`load took ${Math.round(performance.now() - start)} ms`);
T
  cat > secrets.ts <<'T'
const service = "lokma-proof", name = "one";
await Bun.secrets.set({ service, name, value: "first", allowUnrestrictedAccess: true });
await Bun.secrets.set({ service, name, value: "zür", allowUnrestrictedAccess: true });
const value = await Bun.secrets.get({ service, name });
console.log(value, await Bun.secrets.delete({ service, name }), await Bun.secrets.delete({ service, name }), await Bun.secrets.get({ service, name }));
T
  cat > orphans.ts <<'T'
const child = Bun.spawn(["perl", "-MPOSIX", "-e", 'exit if fork; POSIX::setsid(); exit if fork; open F, ">", "orphan"; print F $$; close F; sleep 300']);
await child.exited;
while (!(await Bun.file("orphan").exists()) || !(await Bun.file("orphan").text())) await Bun.sleep(20);
await Bun.sleep(300);
console.log("left");
T
  cat > memory.ts <<'T'
let text = "";
for (let i = 0; i < 200_000; i++) text += i;
const map = new Map(Array.from({ length: 200_000 }, (_, i) => [i, { i, s: `s${i}` }]));
Bun.gc(true);
console.log(text.length, map.size, process.memoryUsage().rss > 0);
T
  try signature "" 60 codesign --verify --strict "$lokma"
  try entitlement allow-jit 60 codesign -d --entitlements - "$lokma"
  try revision 1. 20 "$lokma" --revision
  try hello "hello 42" 20 "$lokma" hello.js
  try server "served 5 darwin arm64" 30 "$lokma" serve.ts
  try languages "24 Aralık 21:00:00 12,34,567.5 aäz" 30 "$lokma" languages.ts
  try load "load " 60 "$lokma" load.ts
  try memory "1088890 200000 true" 60 "$lokma" memory.ts
  try sqlite 1 30 "$lokma" -e 'import { Database } from "bun:sqlite"; console.log(new Database(":memory:").query("select 1 as one").get().one)'
  try "backend webkit" "not available in Lokma yet" 30 "$lokma" -e 'try { new Bun.WebView({ backend: "webkit" }) } catch (error) { console.log(error.message) }'
  try secrets "zür true false null" 60 "$lokma" secrets.ts
  try "no orphans" left 60 "$lokma" --no-orphans orphans.ts
  if [ -s orphan ]; then
    if kill -0 "$(cat orphan)" 2> /dev/null; then
      failed=$((failed + 1))
      echo "WRONG   no orphans: process $(cat orphan) lives on"
    fi
  fi
  try compile "" 120 "$lokma" build --compile serve.ts --outfile served
  if [ -x served ]; then
    try "signature of the compiled program" "" 60 codesign --verify --strict served
    try "compiled program" "served 5 darwin arm64" 30 ./served
    stat -f '%z bytes, compiled' served
  fi
  stat -f '%z bytes, lokma' "$lokma"
  echo "$failed wrong"
  [ "$failed" = 0 ]
}

case ${1:-} in
  build) build_there ;;
  proof) proof "${2:?the path of lokma}" ;;
  *) echo "usage: macos.sh build | proof <path of lokma>" >&2; exit 2 ;;
esac
