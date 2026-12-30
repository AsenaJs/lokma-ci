#!/usr/bin/env bash
set -euo pipefail
into=${1:?the folder that gets node_modules}
fetched() {
  local name=$1 file=$2 sum=$3 got
  curl -sSfL --retry 5 --retry-all-errors --connect-timeout 30 -o "$work/package.tgz" "https://registry.npmjs.org/$name/-/$file"
  got=$(openssl dgst -sha512 -binary "$work/package.tgz" | openssl base64 -A)
  [ "$got" = "$sum" ] || { echo "$file is not the package that is meant: sha512-$got" >&2; exit 1; }
  mkdir -p "$into/node_modules/$name"
  tar -xzf "$work/package.tgz" -C "$into/node_modules/$name" --strip-components 1
  echo "$file ok"
}
work=$(mktemp -d)
fetched hono hono-5.0.4.tgz W/f29eDpgufXaNC7fciTRv5kWzK8clsJ5a6iK2qqqFA/z+t+Px7XkzV57TTwwOPLZEi2eCzYBEePyJ/vHQQ4nQ==
fetched zod zod-4.6.7.tgz g8W2D2kU6a8untc053fX1uVBKzM7yqAxW/3zwk83+6RyF2+SKOuV+c0wBDhUwzV1PaGapmZH+rmcUzPf+3CGwg==
fetched @hono/zod-validator zod-validator-0.9.2.tgz ZQYspiuCcxcy3vPEIegrs+8NcSnDzdQYRzJmu/Y8rZJi0DFJX73IYCK8jXp+ulLRZ/R14LwElylyGURaQWGJaw==
rm -r "$work"
