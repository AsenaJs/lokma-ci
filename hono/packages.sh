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
fetched react react-19.3.1.tgz QNhWdt7nrgVWWQG58QuGsAR3jv3Hbe4mb4vz7w2csnHavciZJgda1CPNaldF6eVxv90ud3jUXpKlHL69gO38yw==
fetched react-dom react-dom-19.3.1.tgz Y0bARz53lhEC1NMCASs0/j+faB/zqt3R8hpvg1e8+61ZVJ4UL0UdC4cBbXfZMcIuhrfgeILTLe+ZeBCavQPtKQ==
fetched scheduler scheduler-0.28.0.tgz juorfCmIkIw8tT+p5BXSm6PJjQF/ycEYmKyzURCIt/RaZIhL+PulbQ9Yu2z1HdOJDdqDTlxA1+xKBmHXJsczAw==
fetched drizzle-orm drizzle-orm-0.45.4.tgz NiM1YZpJ2UxyeE67DpDDZ+Tsw4YLX3trSlkNT7Tm9eKoUNb1LvaAaQzXgYQsWs+AQ9TUmmwMmBOCXuqqxUWKKQ==
rm -r "$work"
