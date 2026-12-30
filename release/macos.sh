#!/usr/bin/env bash
set -euo pipefail

root=${GITHUB_WORKSPACE:-$PWD}
source=$root/lokma
kept=$root/kept
tools=$kept/tools
out=$root/out
build=$source/build/release

given=$root/given
llvm_version=23.1.1
bun_version=1.5.0
options=(--profile=release --engine=quickjs --os=darwin --arch=aarch64 --lto=off --rust-lto=off --trimmable=${TRIMMABLE:-off} --static-sqlite=on --code-tools=on --build-type=MinSizeRel --cacheDir="$kept/downloads")

fetched() {
  curl -sSfL --retry 5 --retry-all-errors --connect-timeout 30 -o "$3" "$1"
  echo "$2  $3" | shasum -a 256 -c -
}

surroundings() {
  export BUN_TOOLCHAIN_LLVM=$tools/llvm BUN_INSTALL_CACHE_DIR=$kept/npm
  export BUN_ENABLE_CRASH_REPORTING=0 DO_NOT_TRACK=1
  cd "$source"
  GITHUB_SHA=$(git rev-parse HEAD)
  export GITHUB_SHA
}

rust() {
  [ "$(uname -s)" = Linux ] || { echo "Rust is compiled on Linux" >&2; exit 1; }
  set -a
  . "$root/pins.sh"
  set +a
  export PATH="$tools/bun:$tools/llvm/bin:$tools/cargo/bin:$PATH"
  export CARGO_HOME=$kept/cargo RUSTUP_HOME=$tools/rustup RUSTUP_TOOLCHAIN=$RUST_CHANNEL
  mkdir -p "$CARGO_HOME"
  surroundings
  local folder=$source/build/rust-macos nothing=$root/nothing.sdk name
  mkdir -p "$nothing/usr/include/sys" "$given"
  ln -sf lld "$tools/llvm/bin/ld64.lld"
  printf '#!/bin/sh\necho "there is no dsymutil here" >&2\nexit 1\n' > "$tools/llvm/bin/dsymutil"
  chmod +x "$tools/llvm/bin/dsymutil"
  : > "$nothing/usr/include/sys/syscall.h"
  bun scripts/build.ts "${options[@]}" --macos-sdk="$nothing" --build-dir="$folder" "-j${JOBS:-4}" -k0 --target=bun-rust --timings
  bun scripts/build.ts "${options[@]}" --macos-sdk="$nothing" --build-dir="$folder" -t query bun-rust | sed -n 's/^    \([^ ]*\.rlib\)$/\1/p' > "$root/rlibs.txt"
  : > "$given/rlibs.txt"
  while read -r name; do
    cp "$folder/$name" "$given/"
    basename "$name" >> "$given/rlibs.txt"
  done < "$root/rlibs.txt"
  git rev-parse HEAD > "$given/commit"
  [ "$(wc -l < "$given/rlibs.txt")" -gt 100 ] || { echo "too few crates" >&2; exit 1; }
  llvm-objdump -a "$given/$(grep '^libbun_runtime-' "$given/rlibs.txt")" 2> /dev/null | grep -c 'mach-o arm64' > /dev/null || { echo "not for macOS on arm64" >&2; exit 1; }
  echo "$(wc -l < "$given/rlibs.txt") crates, $(du -sh "$given" | cut -f 1)"
  tar -C "$root" -cf - given | zstd -T0 -3 -q -o "$root/rust.tar.zst"
  ls -l "$root/rust.tar.zst"
}

kept_tool() {
  set -a
  . "$root/pins.sh"
  set +a
  export PATH="$tools/bun:$tools/llvm/bin:$tools/cargo/bin:$PATH"
  export CARGO_HOME=$kept/cargo RUSTUP_HOME=$tools/rustup RUSTUP_TOOLCHAIN=$RUST_CHANNEL
  export BUN_CODEGEN_DIR=$source/build/rust-macos/codegen CARGO_TARGET_DIR=$source/build/kept-tool
  cd "$source"
  cargo build --release -p lokma_cut --example kept
  mkdir -p "$root/kept-tool"
  cp "$CARGO_TARGET_DIR/release/examples/kept" "$root/kept-tool/kept"
  ls -l "$root/kept-tool/kept"
}

prepare() {
  [ "$(uname -sm)" = "Darwin arm64" ] || { echo "macOS is built on a Mac with an Apple chip" >&2; exit 1; }
  sw_vers
  xcodebuild -version
  xcrun --sdk macosx --show-sdk-path
  df -h / | tail -n 1
  grep -q "version: \"$llvm_version\"" "$source/scripts/build/ci-images/spec.ts" || { echo "the source wants another LLVM" >&2; exit 1; }
  mkdir -p "$tools" "$kept/npm" "$kept/downloads"
  local work top=LLVM-$llvm_version-macOS-ARM64 name members=()
  if [ ! -e "$tools/bun.done" ]; then
    work=$(mktemp -d)
    fetched "https://github.com/oven-sh/bun/releases/download/bun-v$bun_version/bun-darwin-aarch64.zip" f194c2c97c18cf3b1e55b5be86bcc6f31d8fb614e196da266986df44027e6e67 "$work/mac.zip"
    fetched "https://github.com/oven-sh/bun/releases/download/bun-v$bun_version/bun-linux-x64.zip" a88270d43012c3dd0bf41f1977af753851c383b179c889ae1dba822c43533b8e "$work/linux.zip"
    unzip -q "$work/mac.zip" -d "$work"
    unzip -q "$work/linux.zip" -d "$work"
    mkdir -p "$tools/bun" "$tools/icu"
    mv "$work/bun-darwin-aarch64/bun" "$tools/bun/bun"
    mv "$work/bun-linux-x64/bun" "$tools/icu/bun-linux"
    chmod -x "$tools/icu/bun-linux"
    rm -rf "$work"
    touch "$tools/bun.done"
  fi
  if [ ! -e "$tools/llvm.done" ]; then
    work=$(mktemp -d)
    fetched "https://github.com/llvm/llvm-project/releases/download/llvmorg-$llvm_version/$top.tar.xz" 64220f1c99132ef7e580447781b84f96fbba6862a43a8f6522b423052cd67502 "$work/llvm.tar.xz"
    for name in clang-23 clang clang++ clang-cpp lld ld64.lld llvm-ar llvm-ranlib llvm-objcopy llvm-strip llvm-nm llvm-readobj llvm-readelf llvm-objdump llvm-otool llvm-cxxfilt llvm-symbolizer llvm-profdata llvm-lipo llvm-install-name-tool dsymutil; do
      members+=("$top/bin/$name")
    done
    mkdir -p "$tools/llvm"
    tar -xJf "$work/llvm.tar.xz" -C "$tools/llvm" --strip-components 1 "${members[@]}" "$top/lib/clang/23"
    rm -rf "$work"
    touch "$tools/llvm.done"
  fi
  "$tools/bun/bun" --version
  "$tools/llvm/bin/clang" --version | head -n 1
  "$tools/llvm/bin/ld64.lld" --version
}

link_inputs() {
  [ -d "$build" ] || { echo "there is no build folder" >&2; exit 0; }
  cd "$build"
  rm -rf bun-profile.dSYM cache
  du -sh .
  tar -cf - . | zstd -T0 -3 -q -o "$root/link.tar.zst"
  ls -l "$root/link.tar.zst"
}

build_there() {
  [ "$(uname -sm)" = "Darwin arm64" ] || { echo "macOS is built on a Mac with an Apple chip, with the SDK of its own Xcode: nothing is downloaded from Apple" >&2; exit 1; }
  local code=0
  export PATH="$tools/bun:$tools/llvm/bin:/usr/bin:/bin:/usr/sbin:/sbin"
  export CARGO_HOME=$root/no-cargo RUSTUP_HOME=$root/no-rustup
  MACOS_SDK_PATH=$(xcrun --sdk macosx --show-sdk-path)
  export MACOS_SDK_PATH SDKROOT=$MACOS_SDK_PATH
  export LOKMA_RUST_FROM=$given LOKMA_ICU_FROM=$tools/icu/bun-linux
  surroundings
  [ "$(cat "$given/commit")" = "$GITHUB_SHA" ] || { echo "the Rust is of another commit" >&2; exit 1; }
  bun scripts/build.ts "${options[@]}" --build-dir="$build" "-j${JOBS:-3}" -k0 --target=bun --timings || code=$?
  if [ -f "$build/missing-functions.tsv" ]; then
    echo "functions without a counterpart: $(wc -l < "$build/missing-functions.tsv")"
    cat "$build/missing-functions.tsv"
    if grep -v '^__ZN3JSC9CallFrame13describeFrameEv' "$build/missing-functions.tsv" > /dev/null; then
      echo "a program with stubs is not finished" >&2
      code=1
    fi
  fi
  sysctl vm.swapusage
  [ "$code" = 0 ] || exit "$code"
  mkdir -p "$out"
  cp "$build/bun" "$out/lokma"
  stat -f '%z bytes' "$out/lokma"
  shasum -a 256 "$out/lokma"
  otool -L "$out/lokma"
  echo "taken from the system's ICU:"
  nm -mu "$build/bun-profile" | grep -i icucore || echo nothing
  otool -l "$out/lokma" > "$root/commands.txt"
  grep -A 4 LC_BUILD_VERSION "$root/commands.txt"
  codesign --verify --strict "$out/lokma"
  file "$out/lokma" | grep arm64
}

pack() {
  local packer=$source/packages/lokma/pack.ts packed=$root/packed
  mkdir -p "$packed"
  [ -f "$packer" ] || { echo "this source has no packages/lokma/pack.ts" >&2; exit 1; }
  local words=(--system darwin-arm64 --binary "$out/lokma" --out "$packed")
  if grep -q -- 'commit:' "$packer"; then words+=(--commit "$(git -C "$source" rev-parse HEAD)"); fi
  "$tools/bun/bun" "$packer" "${words[@]}"
  shasum -a 256 "$packed"/*.tgz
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
    echo "$got" | sed -n 1,30p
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
  cat > child.ts <<'T'
const child = Bun.spawn(["perl", "-e", "exit"], { stdout: "ignore", stderr: "ignore" });
await child.exited;
console.log("ended");
T
  cat > leave.pl <<'P'
use POSIX;
exit if fork;
POSIX::setsid();
exit if fork;
open F, ">", "orphan";
print F $$;
close F;
sleep 60;
P
  echo '{"name":"proof","version":"1.0.0","scripts":{"leave":"perl leave.pl > /dev/null 2>&1; sleep 1; echo left"}}' > package.json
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
  try load "load 936082" 60 "$lokma" load.ts
  try "load with LOKMA_JIT=40" "load 936082" 60 env LOKMA_JIT=40 "$lokma" load.ts
  try "memory with LOKMA_JIT=40" "1088890 200000 true" 60 env LOKMA_JIT=40 "$lokma" memory.ts
  echo "jit by itself: $("$lokma" -p process.versions.jit 2>&1 || true), with LOKMA_JIT=40: $(LOKMA_JIT=40 "$lokma" -p process.versions.jit 2>&1 || true)"
  "$lokma" load.ts || true
  LOKMA_JIT=40 "$lokma" load.ts || true
  try memory "1088890 200000 true" 60 "$lokma" memory.ts
  try sqlite 1 30 "$lokma" -e 'import { Database } from "bun:sqlite"; console.log(new Database(":memory:").query("select 1 as one").get().one)'
  try "backend webkit" "not available in Lokma yet" 30 "$lokma" -e 'try { new Bun.WebView({ backend: "webkit" }) } catch (error) { console.log(error.message) }'
  try secrets "zür true false null" 60 "$lokma" secrets.ts
  try "no orphans, a file" ended 20 "$lokma" --no-orphans child.ts
  try "no orphans, a script" left 20 "$lokma" run --no-orphans leave
  if [ ! -s orphan ]; then
    failed=$((failed + 1))
    echo "WRONG   no orphans: the process that leaves was never there"
  elif kill -0 "$(cat orphan)" 2> /dev/null; then
    failed=$((failed + 1))
    echo "WRONG   no orphans: process $(cat orphan) lives on"
    kill -9 "$(cat orphan)"
  else
    echo "ok      no orphans: the process that left is gone"
  fi
  try compile "" 120 "$lokma" build --compile serve.ts --outfile served
  if [ -x served ]; then
    try "signature of the compiled program" "" 60 codesign --verify --strict served
    try "compiled program" "served 5 darwin arm64" 30 ./served
    try "compiled program with LOKMA_JIT=1" "served 5 darwin arm64" 60 env LOKMA_JIT=1 ./served
    stat -f '%z bytes, compiled' served
  fi
  stat -f '%z bytes, lokma' "$lokma"
  echo "$failed wrong"
  [ "$failed" = 0 ]
}

case ${1:-} in
  rust) rust ;;
  kept-tool) kept_tool ;;
  prepare) prepare ;;
  build) build_there ;;
  link-inputs) link_inputs ;;
  pack) pack ;;
  proof) proof "${2:?the path of lokma}" ;;
  *) echo "usage: macos.sh rust | kept-tool | prepare | build | link-inputs | pack | proof <path of lokma>" >&2; exit 2 ;;
esac
