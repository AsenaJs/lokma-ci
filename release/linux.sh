#!/usr/bin/env bash
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
root=${GITHUB_WORKSPACE:-$PWD}
source=$root/lokma
kept=$root/kept
tools=$kept/tools
out=$root/out
build=$source/build/release
system=${SYSTEM:?}
bun_version=1.5.0

fetched() {
  local url=$1 sum=$2 file=$3
  curl -sSfL --retry 5 --retry-all-errors --connect-timeout 30 -o "$file" "$url"
  echo "$sum  $file" | sha256sum -c --quiet
}

room() {
  sudo rm -rf /usr/local/lib/android /usr/share/dotnet /opt/ghc /usr/local/.ghcup /usr/share/swift /opt/hostedtoolcache/CodeQL /usr/local/share/powershell /usr/local/share/chromium /opt/microsoft /opt/google
  if [ ! -e "$root/swap" ]; then
    sudo fallocate -l 12G "$root/swap"
    sudo chmod 600 "$root/swap"
    sudo mkswap "$root/swap" > /dev/null
    sudo swapon "$root/swap"
  fi
  df -h "$root" | tail -n 1
  free -h
}

bun_there() {
  [ ! -x "$tools/bun/bun" ] || return 0
  local name sum work
  case $system in
    linux-x64) name=bun-linux-x64 sum=a88270d43012c3dd0bf41f1977af753851c383b179c889ae1dba822c43533b8e ;;
    linux-arm64) name=bun-linux-aarch64 sum=24f0230bcb70747cf48920197a22ba4e057d67636381a3a764b6a77f7062f159 ;;
  esac
  work=$(mktemp -d)
  fetched "https://github.com/oven-sh/bun/releases/download/bun-v$bun_version/$name.zip" "$sum" "$work/bun.zip"
  unzip -q "$work/bun.zip" -d "$work"
  mkdir -p "$tools/bun"
  mv "$work/$name/bun" "$tools/bun/bun"
  rm -rf "$work"
}

icu_there() {
  local work
  if ! ldconfig -p | grep -q 'libicuuc.so.70 '; then
    work=$(mktemp -d)
    fetched "$ICU_URL" "$ICU_SHA256" "$work/icu.deb"
    sudo dpkg -i "$work/icu.deb" > /dev/null
    rm -rf "$work"
  fi
}

llvm_there() {
  [ ! -e "$tools/llvm.done" ] || return 0
  local work top name members=()
  work=$(mktemp -d)
  top=$(basename "$LLVM_URL" .tar.xz)
  fetched "$LLVM_URL" "$LLVM_SHA256" "$work/llvm.tar.xz"
  for name in "clang-$LLVM_MAJOR" clang clang++ clang-cpp lld ld.lld llvm-ar llvm-ranlib llvm-objcopy llvm-strip llvm-nm llvm-readobj llvm-readelf llvm-objdump llvm-cxxfilt llvm-symbolizer llvm-profdata; do
    members+=("$top/bin/$name")
  done
  mkdir -p "$tools/llvm"
  tar -xJf "$work/llvm.tar.xz" -C "$tools/llvm" --strip-components=1 "${members[@]}" "$top/lib/clang/$LLVM_MAJOR"
  rm -rf "$work"
  touch "$tools/llvm.done"
}

rust_there() {
  [ ! -e "$tools/rust.done" ] || return 0
  local work
  work=$(mktemp -d)
  fetched "$RUSTUP_URL" "$RUSTUP_SHA256" "$work/rustup-init"
  chmod +x "$work/rustup-init"
  (cd "$work" && ./rustup-init -y -q --no-modify-path --profile minimal --default-toolchain "$RUST_CHANNEL" --component rust-src)
  rm -rf "$work"
  touch "$tools/rust.done"
}

sysroot_there() {
  [ ! -e "$tools/sysroot.done" ] || return 0
  local work sysroot=$tools/sysroot triple=$CPU-linux-gnu one container link target
  work=$(mktemp -d)
  sudo rm -rf "$sysroot"
  mkdir -p "$sysroot"
  container=$(docker create "ubuntu@$UBUNTU_IMAGE" true)
  docker export "$container" | tar -x -C "$sysroot" --exclude='dev/*' --no-same-owner --no-same-permissions
  docker rm "$container" > /dev/null
  for one in $LIBC_DEBS; do
    fetched "${one%=*}" "${one##*=}" "$work/package.deb"
    dpkg-deb -x "$work/package.deb" "$sysroot"
  done
  while IFS= read -r link; do
    target=$(readlink "$link")
    case $target in /*) ln -sfn "$sysroot$target" "$link" ;; esac
  done < <(find "$sysroot" -type l)
  if [ ! -e "$sysroot/lib/$triple/libc.so.6" ]; then
    mkdir -p "$sysroot/lib"
    ln -sfn "../usr/lib/$triple" "$sysroot/lib/$triple"
  fi
  if [ "$system" = linux-x64 ] && [ ! -e "$sysroot/lib64" ]; then ln -sfn "usr/lib/$triple" "$sysroot/lib64"; fi
  fetched "$GCC_URL" "$GCC_SHA256" "$work/gcc.tar.gz"
  mkdir "$work/gcc"
  tar -xzf "$work/gcc.tar.gz" -C "$work/gcc"
  for one in "$work"/gcc/*.deb; do dpkg-deb -x "$one" "$sysroot"; done
  rm -rf "$work"
  ls "$sysroot/usr/include/c++"
  touch "$tools/sysroot.done"
}

surroundings() {
  export PATH="$tools/bun:$tools/llvm/bin:$tools/cargo/bin:$PATH"
  export CARGO_HOME=$tools/cargo RUSTUP_HOME=$tools/rustup
  export BUN_TOOLCHAIN_LLVM=$tools/llvm 
  export LINUX_GLIBC_SYSROOT=$tools/sysroot
  export BUN_INSTALL_CACHE_DIR=$kept/npm
  export BUN_ENABLE_CRASH_REPORTING=0 DO_NOT_TRACK=1
  [ -z "${RUST_CHANNEL:-}" ] || export RUSTUP_TOOLCHAIN=$RUST_CHANNEL
}

profile_there() {
  [ "${PROFILE:-none}" = last ] || return 0
  if [ ! -f "$kept/profile/lokma.profdata" ]; then
    echo "::error::no recorded profile is kept for $system: start with profile = record"
    exit 1
  fi
}

prepare() {
  profile_there
  room
  mkdir -p "$tools"
  bun_there
  surroundings
  bun --version
  "$tools/bun/bun" "$here/pins.ts" "$source" "$system" > "$root/pins.sh"
  set -a
  . "$root/pins.sh"
  set +a
  surroundings
  icu_there
  llvm_there &
  local llvm=$!
  rust_there &
  local rust=$!
  sysroot_there
  wait "$llvm"
  wait "$rust"
  surroundings
  clang --version | head -n 1
  ld.lld --version
  rustc --version
  du -sh "$tools"/*/ | sort -h
  df -h "$root" | tail -n 1
}

lokma_build() {
  set -a
  . "$root/pins.sh"
  set +a
  surroundings
  cd "$source"
  GITHUB_SHA=$(git rev-parse HEAD)
  export GITHUB_SHA
  export CCC_OVERRIDE_OPTIONS="# s/-Wl,--icf=safe/-Wl,--icf=safe,--thinlto-cache-dir=${kept//\//\\/}\/downloads\/thinlto,--thinlto-cache-policy=cache_size_bytes=1g/"
  if [ -f "$build/rust-target/plan.json" ]; then
    cargo fetch --locked -q
    cargo fetch --locked -q --manifest-path "$(rustc --print sysroot)/lib/rustlib/src/rust/library/Cargo.toml"
  fi
  local options=(--lto=off --trimmable=on --code-tools=on --build-type=MinSizeRel --cacheDir="$kept/downloads" "-j${JOBS:-4}")
  local profile
  case ${PROFILE:-none} in
    record)
      rm -rf "$kept/profile"
      LLVM_PROFDATA=$tools/llvm/bin/llvm-profdata bun scripts/build/lokma/profile.ts --record-only --build-dir="$build" "${options[@]}"
      mkdir -p "$kept/profile"
      cp -p "$build"-record/profile/lokma-*.profdata "$kept/profile/lokma.profdata"
      python3 -I "$here/profile_for.py" crates "$build-record/rust-target/units" "$(rustc --print sysroot)/bin/rustc" > "$kept/profile/crates.json"
      git rev-parse HEAD > "$kept/profile/commit"
      rm -rf "$build-record"
      ;;
    last) profile_there ;;
    none) ;;
  esac
  if [ "${PROFILE:-none}" != none ]; then
    profile=$kept/profile/lokma.profdata
    echo "profile of $(cat "$kept/profile/commit"), $(sha256sum < "$profile" | cut -c1-12)"
    options+=(--pgo-use="$profile")
  fi
  bun scripts/build.ts --profile=release --engine=quickjs "${options[@]}" --build-dir="$build" --timings
  mkdir -p "$out"
  cp "$build/bun" "$out/lokma"
}

proof() {
  surroundings
  local file=$out/lokma newest work image
  stat -c '%s bytes' "$file"
  sha256sum "$file"
  llvm-readelf --dyn-syms "$file" | grep -oE 'GLIBC_[0-9.]+' | sort -V | uniq -c
  newest=$(llvm-readelf -V "$file" | grep -oE 'GLIBC_[0-9.]+' | sort -V | tail -n 1)
  [ "$(printf '%s\nGLIBC_2.31\n' "$newest" | sort -V | tail -n 1)" = GLIBC_2.31 ] || { echo "asks for $newest" >&2; exit 1; }
  work=$(mktemp -d)
  cp "$file" "$work/lokma"
  cat > "$work/hello.ts" <<'T'
const server = Bun.serve({ port: 0, fetch: () => new Response("served") });
console.log(await (await fetch(server.url)).text(), Math.hypot(3, 4), new Date(0).toISOString(), process.arch);
server.stop(true);
T
  chmod 777 "$work"
  for image in \
    ubuntu@sha256:8feb4d8ca5354def3d8fce243717141ce31e2c428701f6682bd2fafe15388214 \
    ubuntu@sha256:f8094bc50f643efc04935a4bc01e4050c7e117cfaefc6653c8215aa876f7762f \
    debian@sha256:b67460dbc208490b4a9bc304fbf64bdbba683ac535343686e2fe5639eeffd9e6; do
    docker run --rm -v "$work:/work" -w /work "$image" sh -ec '
      . /etc/os-release
      echo "$PRETTY_NAME"
      ./lokma --revision
      ./lokma hello.ts
      ./lokma build --compile hello.ts --outfile hello > /dev/null
      ./hello
      for way in --no-trim --trim --sealed; do
        ./lokma build --compile "$way" hello.ts --outfile hello > told 2>&1 || { cat told; exit 1; }
        echo "$way $(stat -c %s hello) bytes: $(grep -i -E "trim|sealed|cut" told | head -n 1)"
        ./hello
      done
      rm hello told'
  done
  sudo rm -rf "$work"
}

pack() {
  surroundings
  local packer=$source/packages/lokma/pack.ts packed=$root/packed
  mkdir -p "$packed"
  [ -f "$packer" ] || { echo "this source has no packages/lokma/pack.ts" >&2; exit 1; }
  local commit=()
  if grep -q -- 'commit:' "$packer"; then commit=(--commit "$(git -C "$source" rev-parse HEAD)"); fi
  bun "$packer" --system "$system" --binary "$out/lokma" --out "$packed" "${commit[@]}"
  [ "$system" != linux-x64 ] || bun "$packer" --out "$packed" "${commit[@]}"
  sha256sum "$packed"/*.tgz
}

case ${1:-} in
  pack) pack ;;
  prepare) prepare ;;
  build) lokma_build ;;
  proof) proof ;;
  *) echo "usage: linux.sh prepare | build | proof | pack" >&2; exit 2 ;;
esac
