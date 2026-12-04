#!/usr/bin/env bash
# Disposable full-stack proof: protected metrics are scraped and an HTTP trace reaches Jaeger.
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
WORK_DIR="$(mktemp -d)"
PROJECT="${OBSERVABILITY_PROJECT:-taller-web-observability-check}"
PORT="${FRONTEND_PORT:-8096}"
PROM_PORT="${PROMETHEUS_PORT:-9096}"
TRACE_PORT="${JAEGER_PORT:-16696}"
RESULTS_DIR="${OBSERVABILITY_RESULTS_DIR:-$SCRIPT_DIR/results}"
mkdir -p "$RESULTS_DIR"
random_secret() { openssl rand -hex 32; }
random_secret > "$WORK_DIR/scrape-password"
# The temporary directory is 0700 on the host; the mounted file must be readable by non-root collectors.
chmod 644 "$WORK_DIR/scrape-password"
cat > "$WORK_DIR/env" <<EOF
MYSQL_DATABASE=servicios
MYSQL_USER=servicios
MYSQL_PASSWORD=$(random_secret)
MYSQL_ROOT_PASSWORD=$(random_secret)
APP_JWT_SECRET=$(random_secret)
APP_FLYWAY_LOCATIONS=classpath:db/migration,classpath:db/seed-dev,classpath:db/seed-demo
FRONTEND_PORT=$PORT
PROMETHEUS_PORT=$PROM_PORT
JAEGER_PORT=$TRACE_PORT
OBSERVABILITY_PASSWORD_FILE=$WORK_DIR/scrape-password
EOF
compose() {
  docker compose -p "$PROJECT" -f "$INFRA_DIR/docker-compose.yml" -f "$SCRIPT_DIR/compose.yml" \
    --env-file "$WORK_DIR/env" "$@"
}
cleanup() {
  local status=$?
  if [[ $status -ne 0 ]]; then
    compose logs --no-color --tail 30 backend prometheus jaeger >&2 || true
  fi
  compose down -v --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$WORK_DIR"
  exit "$status"
}
trap cleanup EXIT
compose up -d --build --wait --wait-timeout 300
SMOKE_BASE_URL="http://localhost:$PORT" bash "$INFRA_DIR/smoke.sh"
curl -fsS -D "$WORK_DIR/headers" "http://localhost:$PORT/api/v1/system/info" > /dev/null
TRACE_ID="$(awk 'tolower($1)=="x-trace-id:" {gsub("\r", "", $2); print $2}' "$WORK_DIR/headers")"
[[ "$TRACE_ID" =~ ^[0-9a-f]{32}$ ]] || { echo 'Missing HTTP trace ID' >&2; exit 1; }
metrics_ready=0
trace_ready=0
for _ in $(seq 1 30); do
  if curl -fsSG "http://localhost:$PROM_PORT/api/v1/query" --data-urlencode 'query=up{job="servicios"}' \
    > "$WORK_DIR/metrics.json" && jq -e '.data.result | any(.value[1] == "1")' "$WORK_DIR/metrics.json" > /dev/null; then
    metrics_ready=1
  fi
  if curl -fsS "http://localhost:$TRACE_PORT/api/traces/$TRACE_ID" > "$WORK_DIR/trace.json" \
    && jq -e --arg id "$TRACE_ID" '.data | any(.traceID == $id and (.spans | length > 0))' "$WORK_DIR/trace.json" > /dev/null; then
    trace_ready=1
  fi
  [[ $metrics_ready -eq 1 && $trace_ready -eq 1 ]] && break
  sleep 2
done
[[ $metrics_ready -eq 1 ]] || { echo 'Prometheus did not scrape the backend' >&2; exit 1; }
[[ $trace_ready -eq 1 ]] || { echo 'The HTTP trace did not reach Jaeger' >&2; exit 1; }
curl -fsSG "http://localhost:$PROM_PORT/api/v1/query" --data-urlencode 'query=http_server_requests_seconds_count{job="servicios"}' \
  > "$WORK_DIR/http-metrics.json"
jq -e '.data.result | length > 0' "$WORK_DIR/http-metrics.json" > /dev/null
docker compose -p "$PROJECT" -f "$INFRA_DIR/docker-compose.yml" -f "$SCRIPT_DIR/compose.yml" \
  --env-file "$WORK_DIR/env" exec -T prometheus promtool check rules /etc/prometheus/alerts.yml
jq -n --arg time "$(date -u +%FT%TZ)" --arg trace "$TRACE_ID" \
  '{checkedAt:$time, prometheusScrape:true, httpMetrics:true, traceExport:true, traceId:$trace}' \
  > "$RESULTS_DIR/verification.json"
echo 'Observability passed: authenticated scrape, HTTP metrics, alert rules and the matching HTTP trace in Jaeger'
