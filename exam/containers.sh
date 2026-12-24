#!/usr/bin/env bash
set -u

usage='usage: exam/containers.sh <path of lokma, or a package with it (.tgz)> <linux-x64 | linux-arm64> [point ...]'
[ $# -ge 2 ] || { echo "$usage" >&2; exit 2; }
system=$2
case $system in linux-x64 | linux-arm64) ;; *) echo "$usage" >&2; exit 2 ;; esac
here=$(cd "$(dirname "$0")" && pwd -P)
program=$(cd "$(dirname "$1")" && pwd -P)/$(basename "$1")
inside=/given/lokma
case $program in *.tgz) inside=/given/lokma.tgz ;; esac
[ -f "$program" ] || { echo "containers: $1 is not there" >&2; exit 2; }
shift 2
if [ $# = 0 ]; then
  for point in $(cd "$here/points" && ls); do
    case $(cat "$here/points/$point/needs" 2> /dev/null) in
      '' | no-localtime) set -- "$@" "$point" ;;
    esac
  done
fi
table=$(mktemp)
log=$(mktemp)
trap 'rm -f "$table" "$log"' EXIT
status=0
{
  echo "## Exam of $system in containers, without a network"
  echo
  echo '| image | digest | answer |'
  echo '|---|---|---|'
} > "$table"
while read -r image digest how <&3; do
  [ -n "$image" ] || continue
  name=$image
  [ "$digest" = - ] || name=$image@$digest
  echo
  echo "# $image, $how"
  if ! docker pull --quiet "$name"; then
    echo "| $image | $digest | **not run**, the image did not come |" >> "$table"
    [ "$status" = 1 ] || status=3
    continue
  fi
  pinned=$digest
  [ "$digest" != - ] || pinned="$(docker image inspect --format '{{index .RepoDigests 0}}' "$name" | sed 's/.*@//'), not pinned"
  before='true'
  [ "$how" != without-tzdata ] || before='rm -rf /usr/share/zoneinfo /etc/localtime && [ ! -e /usr/share/zoneinfo ] && [ ! -L /etc/localtime ]'
  docker run --rm --init --network none -v "$here:/exam:ro" -v "$program:$inside:ro" -e EXAM_SHA256 -e EXAM_MODES "$name" \
    bash -c "$before && exec bash /exam/run.sh \"\$@\"" exam "$inside" "$system" "$@" < /dev/null 2>&1 | tee "$log"
  code=${PIPESTATUS[0]}
  answer=$(grep '^\*\*' "$log" | tail -1)
  wrong=$(grep '^| .*WRONG' "$log" | cut -d '|' -f 2 | tr -d ' ' | tr '\n' ' ')
  echo "| $image, $how | $pinned | exit $code, ${answer:-**no table**} $wrong|" >> "$table"
  case $code in
    0) ;;
    3) [ "$status" = 1 ] || status=3 ;;
    *) status=1 ;;
  esac
done 3< "$here/images.txt"
echo
cat "$table"
[ -z "${GITHUB_STEP_SUMMARY:-}" ] || { echo; cat "$table"; } >> "$GITHUB_STEP_SUMMARY"
exit $status
