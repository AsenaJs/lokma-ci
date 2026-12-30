#!/bin/bash
set -euo pipefail
folder=$1
mkdir -p "$folder"
program=$folder/bun-lokma
built=

fail() {
  echo "$1" >&2
  exit 1
}

if [ "${BINARY:-}" = stock ]; then
  [ -z "${RUN_ID:-}" ] || fail "stock takes no run of the release"
  [ -n "${COMMIT:-}" ] || fail "name the commit of Lokma whose tests run"
  echo "LOKMA_COMMIT=$COMMIT" >> "$GITHUB_ENV"
  echo "program: the stock Bun $BUN_VERSION of this workflow, tests of $COMMIT"
  exit 0
fi

if [ -n "${RUN_ID:-}" ]; then
  [[ $RUN_ID =~ ^[0-9]+$ ]] || fail "run_id is the number of a run"
  workflow=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$RUN_ID" --jq .path)
  [[ $workflow == .github/workflows/release.yml* ]] || fail "run $RUN_ID is not a run of the release"
  job=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$RUN_ID/jobs?per_page=100" --jq '[.jobs[] | select(.name == "build '"$SYSTEM"'" and .conclusion == "success") | .id][0] // empty')
  [ -n "$job" ] || fail "run $RUN_ID has no finished build of $SYSTEM"
  package=$(mktemp -d)
  gh run download "$RUN_ID" --repo "$GITHUB_REPOSITORY" --name "package-$SYSTEM" --dir "$package"
  packed=("$package"/*lokma-"$SYSTEM"-*.tgz)
  name=$(basename "${packed[0]}")
  curl -sSfL --retry 3 -H "Authorization: Bearer $GH_TOKEN" -o "$package/log.txt" "https://api.github.com/repos/$GITHUB_REPOSITORY/actions/jobs/$job/logs"
  sum=$(grep -a -E "[0-9a-f]{64} +[^ ]*/$name" "$package/log.txt" | tail -1 | grep -oE '[0-9a-f]{64}' | tail -1) || fail "the log of the build names no sum for $name"
  echo "$sum  ${packed[0]}" | sha256sum -c
  tar -xzf "${packed[0]}" -C "$package"
  cp "$package/package/bin/lokma" "$program"
  built=$(grep -oE 'AsenaJs/lokma/tree/[0-9a-f]{40}' "$package/package/LICENSES.md" | head -1 | grep -oE '[0-9a-f]{40}$') || echo "the package names no commit"
else
  [ -n "${BINARY:-}" ] || fail "name a release of this repository in binary, or a run of the release in run_id"
  sum=$(gh release view "$BINARY" --repo "$GITHUB_REPOSITORY" --json body --jq .body | grep -oE '\b[0-9a-f]{64}\b' | head -1)
  gh release download "$BINARY" --repo "$GITHUB_REPOSITORY" --pattern "$BINARY" --output "$program"
  echo "$sum  $program" | sha256sum -c
fi
chmod 755 "$program"

commit=${COMMIT:-$built}
[ -n "$commit" ] || fail "name the commit of Lokma whose tests run"
[ -z "$built" ] || [ "$built" = "$commit" ] || echo "the program is built from $built, the tests are those of $commit"
echo "LOKMA_COMMIT=$commit" >> "$GITHUB_ENV"
echo "program: $(sha256sum "$program" | cut -c1-64), tests of $commit"
