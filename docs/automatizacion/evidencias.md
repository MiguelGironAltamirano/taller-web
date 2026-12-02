# Automation and control evidence

One section per automation or drill, with date and author. Plan: [`plan-automatizacion-control.md`](../../plan-automatizacion-control.md).

---

## 2.4 Structured logs

**Author:** Suyco · 2026-12-01 · branch `feature/structured-logs`

### Change

- `infra/docker-compose.yml`, service `backend`: `LOGGING_STRUCTURED_FORMAT_CONSOLE` defaults to `logstash`, so every log event is one JSON line with `@timestamp`, `level` and `message`. Running `./mvnw spring-boot:run` outside Compose keeps the readable text format.
- On Railway the same variable must be set on the `backend` service of each environment, because Railway does not read the Compose file.

### Check on 5xx errors

`UnexpectedErrorResolver` (`shared/infrastructure/web`) already logs every unhandled exception with `log.error("Unexpected error on {} {}", method, uri, ex)`, so a `5xx` produces an `ERROR` line with the stack trace. No code change was needed.

### Verification status

| Check | Status |
|---|---|
| Variable present in the Compose file | Done (edited) |
| Variable documented in `infra/.env.example` | Done |
| `docker compose logs backend` shows one JSON line per event | **Pending**: Docker is not installed on the author's machine; to be checked by whoever runs the stack |
| CI green | Done on PR #61, commit `d0126ea` (`backend`, `frontend`, `smoke and e2e`, CodeQL) |

---

## 2.8 CI metrics script

**Author:** Suyco · 2026-12-01 · branch `feature/structured-logs`

### Change

- `infra/metrics/ci-metrics.sh` (bash + `gh` + `jq`): reads the runs of the `CI` workflow on `dev` and prints JSON with the number of runs, the success rate and the median and p90 duration in minutes.
- Options: `--since` / `--until` (`YYYY-MM-DD`), `--branch`, `--workflow`, `--repo`, `--limit`, and `--input runs.json` to analyse a saved `gh run list --json conclusion,createdAt,updatedAt` file without `gh`.
- Cancelled and still-running runs are ignored. Percentiles use the nearest-rank method.

### Verification status

| Check | Status |
|---|---|
| `bash -n` syntax check | Done |
| Invalid date and invalid `--limit` exit with code 2 | Done |
| `--help` prints the usage | Done |
| Calculation with `jq` 1.8.2 on a synthetic `--input` file (cancelled and running runs ignored; date range; empty range) | Done. Results match the hand-calculated values: 4 runs, 75 % success, median 20 min, p90 40 min; with `--since 2026-11-01 --until 2026-11-30`: 3 runs, 66.67 %, 20 min, 30 min |
| Metrics against real runs (`gh run list`, 2026-12-01, `bash infra/metrics/ci-metrics.sh`) | Done. Workflow `CI`, branch `dev`: 39 finished runs, 94.87 % success, median 2.78 min, p90 8.22 min |

### How to run

```bash
bash infra/metrics/ci-metrics.sh
bash infra/metrics/ci-metrics.sh --since 2026-11-01 --until 2026-11-30
```

---

## 2.5 Public health endpoint `/healthz`

**Author:** Andre Cuenca · 2026-12-02 · PR #65 (`feature/healthz`)

### Change

- `frontend/nginx.conf`: `location = /healthz` rewrites to `/actuator/health` and proxies to the backend with the same `$backend_upstream` pattern as `/api/`. The rewrite is required because a `proxy_pass` with a variable forwards the original URI unchanged. The rest of Actuator stays private.
- If the backend does not answer, nginx returns `503` with `{"status":"DOWN"}` instead of its HTML error page.
- `infra/smoke.sh`: new step `GET /healthz` → `200` with `"status":"UP"`, so CI and the post-deploy smoke on staging check it.

### Verification status

| Check | Status |
|---|---|
| Smoke check fails before the nginx change (SPA answered `200` with HTML) | Done (local, TDD red) |
| `curl http://localhost:8088/healthz` → `{"groups":["liveness","readiness"],"status":"UP"}` | Done (local) |
| Other Actuator paths not exposed (`/actuator`, `/actuator/health`, `/actuator/info` serve the SPA) | Done (local and staging) |
| CI green | Done on PR #65 (`backend`, `frontend`, `smoke and e2e`, CodeQL) |
| Staging, 2026-12-02 21:54 UTC | `HTTP/2 200`, `cache-control: no-store`, body `{"groups":["liveness","readiness"],"status":"UP"}` |

The body includes `groups` because Actuator probes are enabled. It carries no components or details. `/actuator/health` is used instead of `/readiness` because it includes the database health.

---

## 3.2 / 4.3 Uptime Kuma and Telegram alerts

**Author:** Andre Cuenca · 2026-12-02

### Setup

- Uptime Kuma 1.x runs as a fourth service (`uptime-kuma`, image `louislam/uptime-kuma:1`, volume on `/app/data`) in the staging Railway project.
- Public status page: <https://uptime-kuma-production-fc06b7d9.up.railway.app/status/servicios>. The admin panel credentials are not stored in the repository.
- Alerts go to the team's Telegram group through a bot, enabled by default on every monitor.

| Monitor | Type | Target | Condition |
|---|---|---|---|
| Staging · Web | HTTP(s) | `https://frontend-production-5ede5076.up.railway.app/` | `200`, certificate expiry notification on |
| Staging · API | HTTP(s) - Keyword | `/api/v1/system/info` | contains `"name":"servicios"` |
| Staging · Salud | HTTP(s) - Keyword | `/healthz` | contains `"UP"` |

All monitors: interval 60 s, 1 retry after 30 s, request timeout 10 s. Production monitors are added once the production environment exists.

### Verification status

| Check | Status |
|---|---|
| Telegram test message reaches the group | Done |
| The three staging monitors are `UP` | Done (2026-12-02) |
| Status page answers `200` | Done |
| 7-day availability window | **In progress** since 2026-12-02 |

---

## Drill 4: the application goes down

**Author:** Andre Cuenca · 2026-12-02 · staging

The team was warned in the Telegram group before starting. The backend was stopped and redeployed through the Railway API.

| Event | Time (UTC) | Source |
|---|---|---|
| Backend stopped | **21:37:12** | Railway API |
| Kuma marks API and Salud `DOWN` and sends the alert | **21:39:08** | Kuma heartbeats, Telegram |
| Backend redeployed from the same image | 21:41:33 | Railway API |
| `/healthz` answers `UP` again | 21:41:55 | curl |
| Kuma sends the recovery alert | 21:42:45 | Kuma heartbeats, Telegram |

- **Detection time: 116 s** (target < 2 min: met, with a small margin).
- The Web monitor stayed `UP`: nginx keeps serving the SPA while the backend is down.
- After recovery `/api/v1/system/info` reports the same commit (`5e084af`).

![Telegram alerts during drill 4](img/drill-4-telegram.png)

### Finding

With the backend stopped, requests did not fail at once: they hung until Kuma's default timeout (48 s, 0.8 × interval). The check at 21:37:50 waited 48 s and went `PENDING`, the retry 30 s later waited another 48 s and went `DOWN`. Two fixes:

1. Kuma request timeout lowered to 10 s on every monitor. Expected worst-case detection: about 90 s.
2. `/healthz` fails fast in nginx when the backend does not answer (PR `fix/healthz-fast-fail`).
