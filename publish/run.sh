set -euo pipefail

[[ $RUN =~ ^[0-9]+$ ]] || { echo "not the number of a run: $RUN"; exit 1; }
run=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$RUN")
expect() {
  got=$(jq -r "$1" <<< "$run")
  [ "$got" = "$2" ] || { echo "run $RUN: $1 is '$got', not '$2'"; exit 1; }
}
expect .repository.full_name "$GITHUB_REPOSITORY"
expect .head_repository.full_name "$GITHUB_REPOSITORY"
expect .path .github/workflows/release.yml
expect .head_branch main
expect .event workflow_dispatch
expect .status completed
expect .conclusion success

job=$(gh api --paginate "repos/$GITHUB_REPOSITORY/actions/runs/$RUN/jobs?per_page=100" \
  --jq '.jobs[] | select(.name == "packages" and .conclusion == "success") | .id')
[[ $job =~ ^[0-9]+$ ]] || { echo "run $RUN has no single successful job named packages"; exit 1; }
gh api --allow-escape-sequences "repos/$GITHUB_REPOSITORY/actions/jobs/$job/logs" > log.txt
jq -r '"Run \(.id): \(.display_title), commit \(.head_sha), \(.html_url)"' <<< "$run" | tee -a "$GITHUB_STEP_SUMMARY"

mapfile -t sources < <(sed -nE 's/^[^ ]+Z SOURCE +([0-9a-f]{40})[[:space:]]*$/\1/p' log.txt)
[ "${#sources[@]}" = 1 ] || { echo "the job packages of run $RUN printed ${#sources[@]} lines SOURCE <commit>, expected one"; exit 1; }
commit=${sources[0]}
status=$(gh api "repos/AsenaJs/lokma/compare/$commit...lokma" --jq .status) || status=unknown
case $status in
  ahead | identical)
    echo "Source: AsenaJs/lokma at $commit, which is in the branch lokma" | tee -a "$GITHUB_STEP_SUMMARY"
    ;;
  *)
    message="Source: AsenaJs/lokma at $commit, which is NOT in the branch lokma (compare: $status). These packages cannot be published."
    echo "## $message" >> "$GITHUB_STEP_SUMMARY"
    if [ "$DRY_RUN" != true ]; then
      echo "::error::$message"
      exit 1
    fi
    echo "::warning::$message The rehearsal goes on."
    ;;
esac

if ! curl -sSfL --retry 3 -o /dev/null "https://github.com/AsenaJs/lokma/tree/$commit"; then
  message="The source of Lokma at $commit, which LICENSES.md links, does not open."
  echo "## $message" >> "$GITHUB_STEP_SUMMARY"
  [ "$DRY_RUN" = true ] || { echo "::error::$message"; exit 1; }
  echo "::warning::$message"
fi
