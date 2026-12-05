# Automation and control evidence

One section per automation or drill, with date and author. Responsibilities: [platform plan](../../plan/miguel.md). Current closure status: [technical review](../calidad/estado-cierre.md).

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

---

## Drill 2: the build fails

**Author:** David Sevan · 2026-12-03 (UTC; 2026-12-02 evening in Lima) · staging

Staging is deployed by the `deploy-staging` job of `ci.yml`, which runs `railway up` from the runner. The drill runs the same command from a local branch, so nothing reaches `dev` and no PR is needed. Branch `drill/broken-build` (local only, not pushed) adds `&& exit 1` to the Maven step of `backend/Dockerfile`.

| Event | Time (UTC) | Source |
|---|---|---|
| `railway up` for the `backend` service | 00:39:46 | Railway CLI |
| Deployment `96b7942d` created | 00:39:52 | Railway API |
| `Build Failed: ... Failed to build an image`, CLI exit code 1 | 00:40:33 | Railway CLI |

Result:

- `96b7942d` is `FAILED`. The previous deployment `bd2f9d3c` stays `SUCCESS`.
- Right after the failure `/api/v1/system/info` still reported commit `8da684c` and `/healthz` answered `UP`. The Web, API and Salud monitors stayed green.
- A failed build never touches the running service, so there is no downtime.

---

## Drill 3: the new version does not start

**Author:** David Sevan · 2026-12-03 (UTC) · staging

Branch `drill/no-start` (local only, not pushed): `backend/start.sh` starts Java with `--server.port=not-a-port`. The image builds, but Spring Boot fails at startup.

| Event | Time (UTC) | Source |
|---|---|---|
| `railway up` for the `backend` service | 00:41:06 | Railway CLI |
| Deployment `e0a4ed32` created | 00:41:07 | Railway API |
| Kuma sends `Staging · Salud` down (`503`) and `Staging · API` down (`timeout of 10000ms exceeded`) | about 00:43 (7:43 PM Lima) | Telegram |
| `1/1 replicas never became healthy! Healthcheck failed!`, CLI exit code 1 | 00:46:57 | Railway CLI |
| Restore: `railway up` of `dev` (`8da684c`), deployment `ec824725` | 00:51:28 | Railway CLI |
| `Deploy complete` | 00:51:53 | Railway CLI |
| `/healthz` answers `200 UP`, API serves `8da684c` again | 00:52:00 | curl |

![Telegram alerts during drill 3](img/drill-3-telegram.jpg)

Result:

- `e0a4ed32` is `FAILED`: the healthcheck on `/actuator/health/readiness` never passed.
- **The expected behaviour did not happen.** The plan expected Railway to keep serving the previous version. Instead staging answered `503` from about 00:41 to 00:51 UTC (about 10 minutes; the alert at about 00:43 puts detection at about 2 minutes), until the previous code was deployed again by hand.
- The `Web` monitor stayed up because nginx keeps serving the SPA.

### Finding

The `backend` service has a volume (`backend-volume`, mounted at `/app/evidences`; checked with the Railway API). A Railway volume can be attached to one running instance at a time, so Railway stops the old instance before it starts the new one. When the new one never becomes healthy there is nothing left serving traffic. The healthcheck stops Railway from marking the new deployment as good, but with a volume it does not keep the old version running.

Consequences:

1. For this service a version that does not start means downtime until someone redeploys or rolls back. Kuma detects it in about 2 minutes, which is what the monitoring is for.
2. The CI job `deploy-staging` already fails in `Wait until the deployment is healthy` in this case, so the team is told in GitHub as well.
3. Possible mitigation, not applied: move the uploaded evidence files out of a volume (object storage), so the backend can be deployed without stopping the old instance.

---

## Drill 6: rollback

**Author:** David Sevan · 2026-12-03 (UTC) · staging

Plan step "merge a harmless visible change" was replaced by a marker: the drill deploys the same code with `APP_COMMIT=drill6-new-version`, so `GET /api/v1/system/info` shows which version is serving. Staging is deployed with `railway up` (see drill 2), so nothing reached `dev` and no `git revert` was needed. The rollback uses the Railway API mutation `deploymentRollback`, the same action as the **Rollback** button in *Deployments*.

| Event | Time (UTC) | Source |
|---|---|---|
| Before: active deployment `ec824725`, API serves `8da684c` | 00:58:48 | Railway API, curl |
| New version: `APP_COMMIT=drill6-new-version` and `railway up`, deployment `5d6f4fea` | 00:58:48 | Railway CLI |
| API serves `drill6-new-version` | 00:59:34 | curl |
| Rollback to `ec824725` requested (`deploymentRollback` returns `true`), new deployment `ef0e6bf4` | 00:59:40.7 | Railway API |
| API unreachable in the sample at +16 s | 00:59:57 | curl, sampled every 5 s |
| API serves `8da684c` again | 01:00:02 | curl |

- **Rollback time: 22 s** from the request until the API reports the previous commit.
- **Downtime:** the backend restarts. The API did not answer in the sample at +16 s and was back at +22 s, so the unavailability was shorter than about 20 s (the gap between the last good sample and the first one after).
- `/healthz` answered `UP` afterwards. Deployment `ef0e6bf4` is `SUCCESS`; the one it replaced (`5d6f4fea`) is `REMOVED`.

### Finding

The rollback restores the code **and the environment variables** of the target deployment: the API served `8da684c` right after it, while the service's `APP_COMMIT` variable still held `drill6-new-version`. The variable was set back to `8da684c` by hand afterwards (without redeploying). Until it is corrected, a manual redeploy would report the wrong commit; a normal CI deploy overwrites `APP_COMMIT` anyway.

The deployments of drill 3 and earlier appear as `REMOVED` in the list, but the Railway API reported `canRollback=true` for them. This drill rolled back to the previous deployment only; rolling back to an older removed one was not tried.

---

## Staging verification of the integrated version (`d7d7621`)

**Author:** David Sevan · 2026-12-05 (UTC; 2026-12-04 evening in Lima) · staging, `https://frontend-production-5ede5076.up.railway.app`

Check of the version served after PR #86 was merged into `dev`. Railway was read through its API with a workspace token (read-only queries, plus one `deploymentRestart` mutation for the persistence check). The two requests created for the check carry the text `[VERIF 2026-12-05]`.

### Version and availability

| Check | Result |
|---|---|
| `GET /api/v1/system/info` | `commit: d7d7621a460b8077bba6c7c78c59f55bde78e51d`, the merge commit of PR #86 |
| Deployments | `backend` `1b75cc2a` and `frontend` `6bc24574` are `SUCCESS` (2026-12-04 23:24 and 23:26 UTC) |
| `/`, `/healthz`, `/v3/api-docs`, `/swagger-ui/index.html` | `200` |
| `GET /api/v1/requests` without a token | `401` |
| `/actuator/health`, `/actuator/prometheus` from outside | serve the SPA HTML, no metrics exposed |
| Uptime Kuma | Web, API and Salud `UP`, 100 % over 24 h |
| Open code scanning and Dependabot alerts on `dev` | 0 and 0 |

### Journeys with the demo accounts (26 of 26 checks passed)

- Session: login, `POST /auth/refresh` with the cookie (`200`), without `X-Requested-With` (`403`), logout (`204`), refresh after logout (`401`).
- `SOL-2026-000069`: requester registers, uploads a PNG evidence, supervisor evaluates and assigns, technician starts, comments and resolves, requester confirms (`CERRADA`, `CONFIRMADA`) and rates 5. Another requester gets `404` when downloading the evidence.
- `SOL-2026-000070`: same path up to `RESUELTA`, then the requester rejects the solution and the request goes back to `EN_ATENCION`.
- Filter plus text search, counters, notifications of the three roles, supervisor dashboard, and the admin pages (`200` for the administrator, `403` for a requester).

### Controlled restart (persistence)

| Event | Time (UTC) | Source |
|---|---|---|
| `deploymentRestart` of the active backend deployment `1b75cc2a` | 00:32:59 | Railway API |
| `/healthz` answers `503` | +0 s | curl, every 2 s |
| `/healthz` answers `200` again | +11 s | curl |

After the restart the request is still `CERRADA` with its rating and comment, and the downloaded evidence is byte-identical to the uploaded file, so the data and the volume survive. The outage was shorter than Kuma's 60 s interval, so it raised no alert.

### Findings

1. **A warning every minute in the backend log.** `Failed to publish metrics to OTLP receiver (url=http://localhost:4318/v1/metrics)`: 64 lines in about one hour, because metrics are exported to a collector that does not exist on Railway. Harmless, but it adds noise.
2. **Logs are not structured on Railway.** 0 of 176 lines are JSON: `LOGGING_STRUCTURED_FORMAT_CONSOLE=logstash` is not set on the `backend` service (see section 2.4; PR #84 only documents it).
3. **Not covered:** the automatic closure after 72 h, and the administration screens beyond their read endpoints.
