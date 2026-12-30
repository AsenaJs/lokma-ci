#!/usr/bin/env bash
set -uo pipefail
[ $# = 1 ] || { echo 'usage: patch/zones.sh <program>   which names of time zones a program takes for process.env.TZ, against the stock bun of this machine' >&2; exit 2; }
work=$(mktemp -d)
cat > "$work/zones.mjs" <<'END'
const names = ["america/new_york", "AMERICA/NEW_YORK", "america/New_York", "europe/istanbul", "utc", "Nowhere/City", "../etc/passwd", "/etc/localtime", ":/etc/localtime", "Europe/", "Europe", "a b", "Asia/../UTC", "US/Pacific", "us/pacific", "America/New_York"];
for (const name of names) {
  process.env.TZ = "Europe/Paris";
  const before = new Date(2024, 0, 1).getTimezoneOffset();
  process.env.TZ = name;
  console.log(JSON.stringify(name), before, new Date(2024, 0, 1).getTimezoneOffset(), Intl.DateTimeFormat().resolvedOptions().timeZone);
}
END
cat > "$work/start.mjs" <<'END'
console.log(new Date(2024, 0, 1).getTimezoneOffset(), Intl.DateTimeFormat().resolvedOptions().timeZone);
END
say() { TZ=Europe/Paris "$1" "$work/zones.mjs"; for zone in america/new_york Europe/ Nowhere/City; do echo "started with TZ=$zone $(TZ=$zone "$1" "$work/start.mjs")"; done; }
say bun > "$work/stock" 2>&1
say "$1" > "$work/lokma" 2>&1
paste -d '|' "$work/stock" "$work/lokma" | awk -F'|' '{ print ($1 == $2 ? "same   " : "OTHER  ") $1 ($1 == $2 ? "" : "   lokma: " $2) }'
cmp -s "$work/stock" "$work/lokma"
