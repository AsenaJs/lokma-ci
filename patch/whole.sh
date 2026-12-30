#!/usr/bin/env bash
set -euo pipefail
[ $# = 3 ] || { echo 'usage: patch/whole.sh <program> <source of lokma> <starts>   React on the server, a validation with zod, a server with Drizzle and a cold tsc, with and without the second compiler of the JIT
  The packages of whole/packages.txt come from npm with the checksums of the lock files of lokma, and none of their install scripts runs. PACKAGES names a folder with them instead' >&2; exit 2; }
here=$(cd "$(dirname "$0")" && pwd)
program=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
source=$(cd "$2" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/project/scripts" "$work/node_modules"
cp "$here"/whole/react.jsx "$here"/whole/validation.mjs "$here"/whole/drizzle.mjs "$work/project/"
cp -R "$source/scripts/build" "$work/project/scripts/build"
printf '%s\n' '{ "compilerOptions": { "noEmit": true, "strict": true, "target": "esnext", "module": "esnext", "moduleResolution": "bundler", "allowImportingTsExtensions": true, "skipLibCheck": false, "lib": ["esnext", "dom"], "typeRoots": ["./node_modules/@types"], "types": [] }, "include": ["scripts/build/**/*.ts"] }' > "$work/project/tsconfig.json"
if [ -n "${PACKAGES:-}" ]; then
  rmdir "$work/node_modules"
  ln -s "$(cd "$PACKAGES" && pwd)" "$work/node_modules"
else
  while read -r name version sum; do
    curl -sSfL --retry 3 -o "$work/package.tgz" "https://registry.npmjs.org/$name/-/${name##*/}-$version.tgz"
    got="sha512-$(openssl dgst -sha512 -binary "$work/package.tgz" | openssl base64 -A)"
    [ "$got" = "$sum" ] || { echo "$name $version has the sum $got, pinned is $sum" >&2; exit 1; }
    mkdir -p "$work/node_modules/$name"
    tar -xzf "$work/package.tgz" -C "$work/node_modules/$name" --strip-components=1
  done < "$here/whole/packages.txt"
fi
ln -s ../node_modules "$work/project/node_modules"
cd "$work/project"
python3 -I "$here/whole/measure.py" "$program" "$3" "$work"
