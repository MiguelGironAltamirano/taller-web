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
| `docker compose logs backend` shows one JSON line per event | **Pending**: Docker is not installed on the author's machine; to be checked by whoever runs the stack |
| CI green | Pending (PR not opened yet) |

### Pending

- Document the variable in `infra/.env.example` (the author's tooling could not edit that file).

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
