#!/usr/bin/env bash
# Smoke test for the local Docker Compose stack.
#
# Builds and starts the stack with demo data (db/seed-dev and db/seed-demo), waits until every service is healthy,
# checks the API and the SPA through nginx, logs in with a demo user and tears everything down.
# It never reads infra/.env: it generates a throwaway env file so runs are reproducible.
#
# Environment overrides:
#   SMOKE_PROJECT       Compose project name          (default: taller-web-smoke)
#   FRONTEND_PORT       Host port published by nginx  (default: 8089)
#   SMOKE_KEEP_STACK=1  Leave the stack running (e.g. to run Playwright afterwards); tear down later with
#                       docker compose -p <project> -f infra/docker-compose.yml down -v
#   SMOKE_SKIP_BUILD=1  Reuse already built images
#   SMOKE_BASE_URL      Check an already running HTTPS deployment instead of starting Compose
#   SMOKE_EMAIL         Account to log in with, together with SMOKE_PASSWORD: set both or neither. By default the
#   SMOKE_PASSWORD      demo requester (db/seed-dev) logs in and its demo requests and notifications are checked.
#                       With an account of your own, such as the dedicated one on a deployed staging, only the response
#                       contracts are checked, because a fresh account has no requests or notifications yet.
#                       The password is never printed and never appears in a command line.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="$SCRIPT_DIR/docker-compose.yml"
PROJECT="${SMOKE_PROJECT:-taller-web-smoke}"
PORT="${FRONTEND_PORT:-8089}"
BASE_URL="${SMOKE_BASE_URL:-http://localhost:$PORT}"

# "Set" counts even when empty: a CI secret that is missing arrives as an empty variable, and silently falling back to
# the demo account would hide that mistake.
if [[ -n "${SMOKE_EMAIL+set}" || -n "${SMOKE_PASSWORD+set}" ]]; then
  if [[ -z "${SMOKE_EMAIL:-}" || -z "${SMOKE_PASSWORD:-}" ]]; then
    echo "FAIL: SMOKE_EMAIL and SMOKE_PASSWORD must both be set and non-empty (or both left unset)" >&2
    exit 2
  fi
  LOGIN_EMAIL="$SMOKE_EMAIL"
  LOGIN_PASSWORD="$SMOKE_PASSWORD"
  EXPECT_DEMO_DATA=0
else
  LOGIN_EMAIL="estudiante@unmsm.edu.pe"
  LOGIN_PASSWORD='Demo12345!'
  EXPECT_DEMO_DATA=1
fi

ENV_FILE="$(mktemp)"
WORK_DIR="$(mktemp -d)"

compose() {
  docker compose -p "$PROJECT" -f "$COMPOSE_FILE" --env-file "$ENV_FILE" "$@"
}

cleanup() {
  local status=$?
  if [[ $status -ne 0 && -z "${SMOKE_BASE_URL:-}" ]]; then
    echo "--- smoke failed; last backend logs ---" >&2
    compose logs --no-color --tail 60 backend >&2 || true
  fi
  if [[ -n "${SMOKE_BASE_URL:-}" ]]; then
    :
  elif [[ "${SMOKE_KEEP_STACK:-0}" == "1" && $status -eq 0 ]]; then
    echo "Stack '$PROJECT' left running at $BASE_URL"
  else
    compose down -v --remove-orphans >/dev/null 2>&1 || true
  fi
  rm -rf "$ENV_FILE" "$WORK_DIR"
  exit $status
}
trap cleanup EXIT

random_secret() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex 32
  else
    od -An -N32 -tx1 /dev/urandom | tr -d ' \n'
  fi
}

cat >"$ENV_FILE" <<EOF
MYSQL_DATABASE=servicios
MYSQL_USER=servicios
MYSQL_PASSWORD=$(random_secret)
MYSQL_ROOT_PASSWORD=$(random_secret)
FRONTEND_PORT=$PORT
APP_FLYWAY_LOCATIONS=classpath:db/migration,classpath:db/seed-dev,classpath:db/seed-demo
APP_JWT_SECRET=$(random_secret)
APP_EVIDENCES_STORAGE_PATH=/app/evidences
APP_AUTH_REFRESH_COOKIE_SECURE=true
APP_CORS_ALLOWED_ORIGINS=
EOF

step() { printf '==> %s\n' "$*"; }
fail() { printf 'FAIL: %s\n' "$*" >&2; exit 1; }

# Retries a request until it answers 200, so a slow nginx/DNS warm-up does not fail the run.
http_get() {
  local url=$1 out=$2 code=""
  for _ in $(seq 1 15); do
    code=$(curl -s -o "$out" -w '%{http_code}' "$url" || true)
    [[ "$code" == "200" ]] && return 0
    sleep 2
  done
  fail "GET $url answered ${code:-no response}"
}

if [[ -n "${SMOKE_BASE_URL:-}" ]]; then
  step "Checking deployment at $BASE_URL"
elif [[ "${SMOKE_SKIP_BUILD:-0}" == "1" ]]; then
  step "Starting stack '$PROJECT' (no build)"
  compose up -d --wait --wait-timeout 300
else
  step "Building and starting stack '$PROJECT'"
  compose up -d --build --wait --wait-timeout 300
fi
if [[ -z "${SMOKE_BASE_URL:-}" ]]; then
  compose ps --format 'table {{.Service}}\t{{.Status}}'
fi

step "GET /api/v1/system/info through nginx"
http_get "$BASE_URL/api/v1/system/info" "$WORK_DIR/info.json"
grep -q '"name":"servicios"' "$WORK_DIR/info.json" || fail "unexpected system info: $(cat "$WORK_DIR/info.json")"
echo "    $(cat "$WORK_DIR/info.json")"

step "GET / serves the SPA"
http_get "$BASE_URL/" "$WORK_DIR/index.html"
grep -q '<div id="root">' "$WORK_DIR/index.html" || fail "index.html does not contain the SPA root"
echo "    index.html OK"

# Headers chosen after the OWASP ZAP baseline scan (frontend/security-headers.conf): checked on the real responses,
# because a header written in nginx.conf can still be lost by a location that sets its own.
expect_headers() {
  local file=$1 what=$2
  shift 2
  for header in "$@"; do
    grep -qi "^$header" "$file" || fail "$what lacks '$header': $(tr -d '\r' <"$file" | tr '\n' '|')"
  done
}

step "GET / sends the security headers and asks to be revalidated"
curl -s -o /dev/null -D "$WORK_DIR/root.headers" "$BASE_URL/"
expect_headers "$WORK_DIR/root.headers" "/" \
  'content-security-policy: default-src' 'x-frame-options: deny' 'x-content-type-options: nosniff' \
  'strict-transport-security: max-age=31536000' 'permissions-policy: camera=()' \
  'cross-origin-opener-policy: same-origin' 'cross-origin-resource-policy: same-origin' 'cache-control: no-cache'
echo "    security headers OK"

step "GET /assets/* is cached for a year; a missing asset is a 404, not the SPA"
asset=$(grep -o '/assets/[^"]*\.js' "$WORK_DIR/index.html" | head -1)
[[ -n "$asset" ]] || fail "index.html references no /assets/*.js"
curl -s -o /dev/null -D "$WORK_DIR/asset.headers" "$BASE_URL$asset"
expect_headers "$WORK_DIR/asset.headers" "$asset" \
  'cache-control: public, max-age=31536000, immutable' 'cross-origin-resource-policy: same-origin'
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/assets/does-not-exist.js")
[[ "$code" == "404" ]] || fail "a missing asset answered $code (expected 404)"
echo "    $asset cached, missing asset 404 OK"

# Encodes a value as a JSON string literal (quotes and backslashes escaped), so any password can be sent.
json_string() {
  local value=${1//\\/\\\\}
  value=${value//\"/\\\"}
  printf '"%s"' "$value"
}

step "POST /api/v1/auth/login as $LOGIN_EMAIL"
# The body goes through stdin so the password never shows up in the process list.
code=$(printf '{"email":%s,"password":%s}' "$(json_string "$LOGIN_EMAIL")" "$(json_string "$LOGIN_PASSWORD")" |
  curl -s -o "$WORK_DIR/login.json" -D "$WORK_DIR/login.headers" -w '%{http_code}' \
    -H 'Content-Type: application/json' \
    --data-binary @- \
    "$BASE_URL/api/v1/auth/login")
[[ "$code" == "200" ]] || fail "login answered $code: $(cat "$WORK_DIR/login.json")"
grep -q '"accessToken":"' "$WORK_DIR/login.json" || fail "login response has no accessToken"
grep -qi '^set-cookie: refresh_token=' "$WORK_DIR/login.headers" || fail "login did not set the refresh cookie"
echo "    login OK (access token + refresh cookie)"

token=$(sed -n 's/.*"accessToken":"\([^"]*\)".*/\1/p' "$WORK_DIR/login.json")

if [[ "$EXPECT_DEMO_DATA" == "1" ]]; then
  step "GET /api/v1/requests returns the demo requests of $LOGIN_EMAIL"
else
  step "GET /api/v1/requests returns a page of requests for $LOGIN_EMAIL"
fi
code=$(curl -s -o "$WORK_DIR/requests.json" -w '%{http_code}' -H "Authorization: Bearer $token" \
  "$BASE_URL/api/v1/requests")
[[ "$code" == "200" ]] || fail "requests answered $code: $(cat "$WORK_DIR/requests.json")"
if [[ "$EXPECT_DEMO_DATA" == "1" ]]; then
  grep -q '"code":"SOL-' "$WORK_DIR/requests.json" || fail "no demo requests (db/seed-demo not applied?)"
  echo "    demo requests OK"
else
  if ! grep -q '"items":\[' "$WORK_DIR/requests.json" || ! grep -q '"total":[0-9]' "$WORK_DIR/requests.json"; then
    fail "requests is not a page: $(head -c 300 "$WORK_DIR/requests.json")"
  fi
  echo "    requests page OK"
fi

step "GET /api/v1/notifications requires a session and lists the notifications of $LOGIN_EMAIL"
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/api/v1/notifications")
[[ "$code" == "401" ]] || fail "notifications without a token answered $code (expected 401)"
code=$(curl -s -o "$WORK_DIR/notifications.json" -w '%{http_code}' -H "Authorization: Bearer $token" \
  "$BASE_URL/api/v1/notifications")
[[ "$code" == "200" ]] || fail "notifications answered $code: $(cat "$WORK_DIR/notifications.json")"
if [[ "$EXPECT_DEMO_DATA" == "1" ]]; then
  grep -q '"requestCode":"SOL-' "$WORK_DIR/notifications.json" || fail "no demo notifications: $(head -c 300 "$WORK_DIR/notifications.json")"
else
  [[ "$(tr -d ' \t\r\n' <"$WORK_DIR/notifications.json" | head -c 1)" == "[" ]] ||
    fail "notifications is not a JSON list: $(head -c 300 "$WORK_DIR/notifications.json")"
fi
echo "    notifications OK"

step "GET /v3/api-docs returns OpenAPI JSON"
http_get "$BASE_URL/v3/api-docs" "$WORK_DIR/api-docs.json"
grep -q '"openapi"' "$WORK_DIR/api-docs.json" || fail "unexpected api-docs response: $(head -c 200 "$WORK_DIR/api-docs.json")"
echo "    api-docs OK"

step "GET /healthz exposes only the public health status"
http_get "$BASE_URL/healthz" "$WORK_DIR/healthz.json"
grep -q '"status":"UP"' "$WORK_DIR/healthz.json" || fail "unexpected healthz response: $(head -c 200 "$WORK_DIR/healthz.json")"
echo "    healthz OK: $(cat "$WORK_DIR/healthz.json")"

step "Smoke test passed"
