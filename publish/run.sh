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
gh api "repos/$GITHUB_REPOSITORY/actions/jobs/$job/logs" > log.txt
jq -r '"Run \(.id): \(.display_title), commit \(.head_sha), \(.html_url)"' <<< "$run" | tee -a "$GITHUB_STEP_SUMMARY"
