#!/usr/bin/env bash
# CI metrics from GitHub Actions: success rate and pipeline duration (median and p90).
#
# Usage:
#   bash infra/metrics/ci-metrics.sh [--repo OWNER/NAME] [--branch BRANCH] [--workflow NAME]
#                                    [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--limit N]
#                                    [--input runs.json]
#
# Needs `gh` (authenticated) and `jq`. With --input it reads a saved `gh run list --json
# conclusion,createdAt,updatedAt` file instead and does not need `gh`.
# Cancelled and still-running runs are ignored. Percentiles use the nearest-rank method.
set -euo pipefail

REPO="MiguelGironAltamirano/taller-web"
BRANCH="dev"
WORKFLOW="CI"
LIMIT=200
SINCE=""
UNTIL=""
INPUT=""

usage() { sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; }

while [ $# -gt 0 ]; do
  case "$1" in
    --repo) REPO="${2:?--repo needs a value}"; shift 2 ;;
    --branch) BRANCH="${2:?--branch needs a value}"; shift 2 ;;
    --workflow) WORKFLOW="${2:?--workflow needs a value}"; shift 2 ;;
    --since) SINCE="${2:?--since needs a value}"; shift 2 ;;
    --until) UNTIL="${2:?--until needs a value}"; shift 2 ;;
    --limit) LIMIT="${2:?--limit needs a value}"; shift 2 ;;
    --input) INPUT="${2:?--input needs a value}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done

for date in "$SINCE" "$UNTIL"; do
  if [ -n "$date" ] && ! [[ "$date" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]; then
    echo "Dates must look like YYYY-MM-DD: $date" >&2
    exit 2
  fi
done
if ! [[ "$LIMIT" =~ ^[0-9]+$ ]]; then
  echo "--limit must be a number: $LIMIT" >&2
  exit 2
fi

command -v jq >/dev/null || { echo "jq is required" >&2; exit 1; }

if [ -n "$INPUT" ]; then
  runs=$(cat "$INPUT")
else
  command -v gh >/dev/null || { echo "gh is required (or pass --input)" >&2; exit 1; }
  runs=$(gh run list -R "$REPO" --workflow "$WORKFLOW" --branch "$BRANCH" -L "$LIMIT" \
    --json conclusion,createdAt,updatedAt)
fi

printf '%s' "$runs" | jq --arg since "$SINCE" --arg until "$UNTIL" --arg branch "$BRANCH" \
  --arg workflow "$WORKFLOW" '
  def pct($p): sort | .[(($p * length) | ceil) - 1];
  def round2: (. * 100 | round) / 100;

  [ .[]
    | select(.conclusion == "success" or .conclusion == "failure" or .conclusion == "timed_out")
    | select($since == "" or .createdAt[:10] >= $since)
    | select($until == "" or .createdAt[:10] <= $until)
    | { ok: (.conclusion == "success"),
        min: (((.updatedAt | fromdate) - (.createdAt | fromdate)) / 60) }
  ] as $runs
  | if ($runs | length) == 0 then
      { workflow: $workflow, branch: $branch, runs: 0, note: "No finished runs in the selected range" }
    else
      { workflow: $workflow,
        branch: $branch,
        since: (if $since == "" then null else $since end),
        until: (if $until == "" then null else $until end),
        runs: ($runs | length),
        success_rate_pct: ((100 * ($runs | map(select(.ok)) | length) / ($runs | length)) | round2),
        median_min: ($runs | map(.min) | pct(0.5) | round2),
        p90_min: ($runs | map(.min) | pct(0.9) | round2) }
    end'
