#!/usr/bin/env bash
# Run from the repository root. No Docker socket or deployment credentials in Trivy.
set -euo pipefail
cache=${TRIVY_CACHE_DIR:-${XDG_CACHE_HOME:-$HOME/.cache}/commerce-trivy}
mkdir -p "$cache"
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
if [[ $# == 0 ]]; then
  label=Lockfiles
  git ls-files -z '*Cargo.lock' '*package-lock.json' '*pnpm-lock.yaml' |
    tar -cf - --null -T - | tar -xf - -C "$scratch"
  set -- fs --include-dev-deps /scan
else
  label=$1
  docker save "$label" -o "$scratch/image.tar"
  set -- image --input /scan/image.tar "${@:2}"
fi
status=0
docker run --rm -v "$cache:/root/.cache/trivy" -v "$scratch:/scan:ro" \
  aquasec/trivy@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36 "$@" \
  --no-progress --scanners vuln --severity HIGH,CRITICAL --exit-code 1 --format json > "$scratch/scan.json" || status=$?
jq -er --arg label "$label" '
    if (.Results | length) == 0 then error("Empty scan for " + $label) else . end |
    [.Results[] | .Target as $target | .Vulnerabilities[]? |
      [$target, .Severity, .VulnerabilityID, .PkgName, .InstalledVersion, (.FixedVersion // "")]] as $rows |
    ($rows | map(select(last != "")) | length) as $fixed |
    ($rows[] | @tsv),
    "\($label) | Fix listed: \($fixed) | No fix listed: \(($rows | length) - $fixed)"
  ' "$scratch/scan.json" > "$scratch/report"
cat "$scratch/report"
if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
  tail -1 "$scratch/report" >> "$GITHUB_STEP_SUMMARY"
  echo >> "$GITHUB_STEP_SUMMARY"
fi
exit "$status"
