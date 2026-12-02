# Plan para cumplir la propuesta de Automatización y Control de Software

**Proyecto:** Sistema Web Inteligente para la Gestión Integral de Servicios Universitarios
**Equipo del curso:** David Sevan, Miguel, Angela, Lita, Andre Cuenca y Suyco
**Base:** presentación *Plan de Automatización v2* (semana 8) y el estado real de la rama `dev` al 2026-11-24.

**Decisiones:**
1. **Railway sustituye a Dokploy.** Hace lo mismo (despliegue por rama, build desde los Dockerfiles, MySQL con volumen, HTTPS, logs y rollback), ya hay un staging funcionando y no hace falta administrar una VPS.
2. **Costo cero: dos cuentas de prueba de Railway**, una por ambiente, encendidas solo durante la **ventana de presentación** (como máximo dos semanas). Cada prueba trae 5 USD de crédito por 30 días; una semana encendida gasta unos 2,5–3 USD.
3. Todo lo que se pueda preparar sin la nube (cambios de código, workflows, protección de ramas) se hace **antes**, gratis, en GitHub y en local.

---

## 0. Cómo usar este documento

- Las fases van **en orden**. Cada tarea indica **responsable**, **depende de**, **pasos**, **terminado cuando** y **evidencia**.
- En adelante, **P** es la semana de la presentación. "P−2" significa dos semanas antes.
- Lo que toca el repositorio se hace como siempre: rama `feature/*` o `chore/*` → PR hacia `dev` → CI en verde → merge.
- Evidencia (capturas, salidas de `curl`, enlaces a ejecuciones de Actions) en `docs/automatizacion/evidencias.md`, con fecha y autor.
- **Ningún secreto en el repo ni en el chat del grupo**: contraseñas de MySQL, `APP_JWT_SECRET`, cuentas de prueba y token de Telegram van solo en Railway, Kuma o *GitHub Secrets*.

---

## 1. Punto de partida

| Lo que promete la presentación | Estado en `dev` | Qué falta |
|---|---|---|
| Pruebas en cada push y bloqueo si fallan | ✅ 83 archivos de test backend (JUnit 5, Testcontainers MySQL, ArchUnit), 51 frontend (Vitest), 11 suites E2E (Playwright) | Que GitHub **impida** el merge si el CI falla (protección de ramas no configurada o no verificada) |
| CI con GitHub Actions | ✅ `ci.yml`: `backend`, `frontend`, `smoke and e2e` (~8 min, en verde). Además CodeQL y Dependabot | Solo corregir la presentación (son 3 jobs) |
| CD: `dev` → staging, `main` → producción | ⚠️ Staging en Railway (cuenta de prueba de Angela) siguiendo `dev`, pero **despliega sin esperar al CI**. No hay producción | *Wait for CI*, cuenta y ambiente de producción, administrador inicial, verificación post-despliegue |
| Uptime Kuma cada 60 s con alertas | ❌ | `/healthz`, Kuma, monitores, alertas por Telegram |
| Logs estructurados (JSON) | ❌ | Formato estructurado de Spring Boot |
| Carga (k6) y seguridad (ZAP) sobre staging | ⚠️ k6 solo local y manual; ZAP no existe | Workflow contra staging |
| Rollback, build fallido, caída | ❌ Sin evidencia | Simulacros |
| Indicadores de la semana 16 | ❌ | Script de métricas + datos de Kuma + informe |

---

## 2. Responsables

| Integrante | Responsabilidad | Por qué |
|---|---|---|
| **Angela** | **Cuenta A (staging)**: *Wait for CI*, healthcheck, variables, renovación de la prueba; documentación de despliegue | Ya administra el Railway actual |
| **Miguel** | **Cuenta B (producción + Kuma)**; protección de ramas, *environments* y secretos de GitHub, accesos al repo para Andre y Suyco, administrador inicial de producción, release a `main` | Es dueño del repositorio y del módulo de autenticación |
| **David Sevan** | Commit desplegado en `/api/v1/system/info`, workflow de **verificación post-despliegue**, simulacros de build fallido y **rollback** | Conoce el backend; tareas autocontenidas |
| **Andre Cuenca** | Endpoint **`/healthz`**, **Uptime Kuma**, **alertas por Telegram**, simulacro de caída | Bloque cerrado y fácil de demostrar; no exige conocer todo el código |
| **Suyco** | **Logs estructurados**, simulacro de error en tiempo de ejecución y **script de indicadores** | Cambio pequeño de configuración + análisis de datos; no exige conocer todo el código |
| **Lita** | Usuario de smoke, **k6 + ZAP sobre staging**, simulacro de CI que bloquea, coordinación de simulacros, evidencias, informe y presentación | Responsable de calidad y documentación |

Revisión de PRs: las de Andre y Suyco las revisa **Miguel** o **David Sevan**; las de Miguel, **David Sevan**.

> Andre Cuenca y Suyco no participan en el curso de Taller Web: lo primero es que Miguel les dé acceso al repositorio (1.1) y que lean `docs/guia-levantamiento.md` para levantar el proyecto en local.

---

## 3. Cronograma

| Cuándo | Fases | Hito |
|---|---|---|
| **Ya** (antes de P−2) | 1 (preparación) y 2 (cambios en el repo, gratis) | Todo el código y los workflows listos en `dev` |
| **Ya, mientras viva la prueba actual** | 3 (staging actual: *Wait for CI* y simulacros) | Evidencia de cada fila de *Control de excepciones* |
| **P−2 a P−1** | 4 (levantar staging y producción para la ventana) | Ambos ambientes en línea, Kuma con alertas |
| **P−1 a P** | 5 (ventana de observación y demo) | 7 días de disponibilidad medidos; presentación |
| **Después de P** | 6 (cierre) | Proyectos eliminados, indicadores, informe |

```text
F1 Preparación ─► F2 Cambios en el repo ─┬─► F3 Simulacros en el staging actual ─┐
                                          └──────────────────────────────────────┴─► F4 Ventana: A + B ─► F5 Observación y demo ─► F6 Cierre
```

---

## Fase 1 — Preparación (ya)

### 1.1 Accesos · **Miguel**

1. Agregar a **Andre Cuenca** y **Suyco** como colaboradores del repositorio con permiso *Write*.
2. Confirmar que ambos levantan el proyecto en local con `docs/guia-levantamiento.md`.

### 1.2 Fecha de vencimiento de la prueba actual · **Angela**

1. En Railway → *Workspace Settings → Usage*: anotar **cuándo vence** la prueba y **cuánto crédito queda**.
2. Comunicarlo al grupo. De esa fecha depende:
   - si los simulacros de la fase 3 se pueden hacer con el staging actual (si vence antes de terminarlos, se hacen en la ventana de la fase 4);
   - si en la fase 4 hace falta una cuenta nueva para staging (si vence antes de P o le queda poco crédito).
3. Desactivar los **PR environments** (ambientes automáticos por PR): gastan crédito.

### 1.3 Proteger `dev` y `main` · **Miguel**

GitHub → Settings → Rules → *New branch ruleset*, para `dev` y `main`:

- Exigir pull request (1 aprobación).
- Exigir los checks **`backend`**, **`frontend`**, **`smoke and e2e`** y CodeQL (`Analyze (java-kotlin)`, `Analyze (javascript-typescript)`).
- Exigir rama actualizada; bloquear *force push* y borrado.

**Terminado cuando:** en una PR con el CI en rojo el botón *Merge* aparece bloqueado.

### 1.4 Environments y variables de GitHub · **Miguel**

| Dónde | Nombre | Valor |
|---|---|---|
| Variable del repo | `RAILWAY_ACTIVE` | `false` (se pone en `true` solo durante la ventana; ver 2.2) |
| Environment `staging` | variable `APP_URL` | URL de staging |
| Environment `staging` | secretos `SMOKE_EMAIL`, `SMOKE_PASSWORD`, `DEMO_PASSWORD` | ver 2.6 y 2.7 |
| Environment `production` | variable `APP_URL` | URL de producción |

---

## Fase 2 — Cambios en el repositorio (ya, sin costo)

Todo se prueba en local y en el CI. No necesita Railway.

### 2.1 Mostrar el commit desplegado · **David Sevan**

**Por qué:** comprobar desde fuera **qué versión** está en línea y medir el tiempo de despliegue.

1. Con TDD (prueba primero, en rojo): agregar `commit` a la respuesta de `GET /api/v1/system/info`, leído de la propiedad `app.commit` (por defecto `unknown`).
2. `application.properties`: `app.commit=${RAILWAY_GIT_COMMIT_SHA:unknown}`. Railway inyecta esa variable en cada despliegue.
3. Actualizar `docs/api/contrato-v1.md`.

**Terminado cuando:** en local la respuesta trae `"commit":"unknown"` y las pruebas están en verde.

### 2.2 Workflow de verificación post-despliegue · **David Sevan**

**Depende de:** 2.1, 1.4.

Railway despliega solo (con *Wait for CI*); este workflow **comprueba** que la versión nueva llegó y funciona. Solo corre cuando `RAILWAY_ACTIVE` es `true`, para que no falle cuando los ambientes están apagados.

`.github/workflows/verify-deploy.yml`:

```yaml
name: Verify deployment

on:
  workflow_run:
    workflows: [CI]
    types: [completed]
    branches: [dev, main]

permissions:
  contents: read

jobs:
  verify:
    if: >-
      vars.RAILWAY_ACTIVE == 'true' &&
      github.event.workflow_run.conclusion == 'success' &&
      github.event.workflow_run.event == 'push'
    runs-on: ubuntu-latest
    timeout-minutes: 25
    environment: ${{ github.event.workflow_run.head_branch == 'main' && 'production' || 'staging' }}
    steps:
      - uses: actions/checkout@v5
        with:
          ref: ${{ github.event.workflow_run.head_sha }}

      - name: Wait until Railway serves this commit
        env:
          APP_URL: ${{ vars.APP_URL }}
          SHA: ${{ github.event.workflow_run.head_sha }}
        run: |
          start=$(date +%s)
          for i in $(seq 1 80); do
            if curl -fsS "$APP_URL/api/v1/system/info" | grep -q "\"commit\":\"$SHA\""; then
              echo "Deployed $SHA in $(( $(date +%s) - start )) s after CI"; exit 0
            fi
            sleep 15
          done
          echo "Railway is not serving $SHA after 20 minutes"; exit 1

      - name: Smoke test against staging
        if: github.event.workflow_run.head_branch == 'dev'
        env:
          SMOKE_BASE_URL: ${{ vars.APP_URL }}
          SMOKE_EMAIL: ${{ secrets.SMOKE_EMAIL }}
          SMOKE_PASSWORD: ${{ secrets.SMOKE_PASSWORD }}
        run: bash infra/smoke.sh
```

Notas:
- No configurar *Watch Paths* en el `backend` de Railway: así se redespliega en cada merge y el SHA siempre coincide.
- `workflow_run` solo se activa si el archivo está en la **rama por defecto** del repositorio. Si es `main` (216 commits detrás de `dev`), no correrá hasta el release (4.4) o hasta que Miguel cambie la rama por defecto a `dev`.
- La línea "Deployed … in N s after CI" es el **tiempo de despliegue** para los indicadores.

### 2.3 Administrador inicial de producción · **Miguel**

**Por qué:** producción arranca **sin** `seed-dev` ni `seed-demo` y hoy no hay forma de crear el primer administrador.

1. Con TDD, en `auth`: al arrancar, si **no existe ningún administrador**, crear uno con `APP_BOOTSTRAP_ADMIN_EMAIL` y `APP_BOOTSTRAP_ADMIN_PASSWORD`. Si ya hay uno o las variables están vacías, no hace nada.
2. Documentarlas en `infra/.env.example` y agregarlas vacías por defecto en `infra/docker-compose.yml`.

**Terminado cuando:** pruebas en verde para los tres casos.

### 2.4 Logs estructurados · **Suyco**

Spring Boot 4.1 trae logs estructurados de serie. Se usa **`logstash`** porque sus campos `message` y `level` son los que Railway reconoce para filtrar por nivel.

1. Rama `feature/structured-logs`. En `infra/docker-compose.yml`, servicio `backend`:
   ```yaml
   LOGGING_STRUCTURED_FORMAT_CONSOLE: ${LOGGING_STRUCTURED_FORMAT_CONSOLE:-logstash}
   ```
   y documentarla en `infra/.env.example`. `mvnw spring-boot:run` en local sigue en texto legible.
2. Comprobar que el manejador global de errores registra los `5xx` en nivel `ERROR` con la excepción. Si no, agregarlo con su prueba (pedir apoyo a David Sevan o Miguel).
3. En Railway (fase 4) la misma variable se pone en el `backend` de cada ambiente, porque Railway no usa el compose.

**Terminado cuando:** `docker compose logs backend` muestra una línea JSON por evento con `@timestamp`, `level` y `message`; CI en verde.

### 2.5 Endpoint de salud público · **Andre Cuenca**

**Por qué:** el monitor de "Salud, incluida la base de datos" necesita llegar al Actuator, que no es público (nginx solo pasa `/api/`).

1. Rama `feature/healthz`. En `frontend/nginx.conf`, un `location = /healthz` con `proxy_pass` al backend `/actuator/health`, usando el mismo patrón `set $backend_upstream` que `/api/`.
2. Verificar que la respuesta sea solo `{"status":"UP"}` (sin detalles: es lo predeterminado). `UP` ya implica que la base de datos responde.
3. Agregar en `infra/smoke.sh` la comprobación `GET /healthz` → `UP`.

**Terminado cuando:** `curl http://localhost:8088/healthz` devuelve `{"status":"UP"}` y el CI (que corre el smoke) está en verde.

### 2.6 Usuario dedicado para el smoke · **Lita**

**Por qué:** el smoke contra Railway dejó de pasar porque alguien cambió la contraseña de `estudiante@unmsm.edu.pe`.

1. PR para que `infra/smoke.sh` lea `SMOKE_EMAIL` y `SMOKE_PASSWORD` del entorno, con los valores actuales por defecto.
2. En cada staging que se levante, el administrador crea `smoke@unmsm.edu.pe` con contraseña aleatoria; se guarda en los secretos del environment `staging`. **Nadie** usa esa cuenta a mano.

### 2.7 k6 y ZAP contra staging · **Lita**

> **Regla:** contra staging solo k6 **smoke** (carga ligera); `load`, `stress` y `spike` siguen en local con `infra/k6/run.sh`. La carga gasta crédito de la prueba.

`.github/workflows/staging-quality.yml`, **solo manual** (se ejecuta durante la ventana, no hay staging el resto del tiempo):

```yaml
name: Staging quality

on:
  workflow_dispatch:

permissions:
  contents: read

jobs:
  k6-smoke:
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - uses: actions/checkout@v5
      - uses: grafana/setup-k6-action@v1
      - run: k6 run infra/k6/smoke.js --summary-export k6-summary.json
        env:
          BASE_URL: ${{ vars.APP_URL }}
          DEMO_PASSWORD: ${{ secrets.DEMO_PASSWORD }}
      - uses: actions/upload-artifact@v4
        with: { name: k6-smoke, path: k6-summary.json, retention-days: 30 }

  zap-baseline:
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - uses: actions/checkout@v5
      - uses: zaproxy/action-baseline@v0.14.0
        with:
          target: ${{ vars.APP_URL }}
          allow_issue_writing: false
          rules_file_name: .zap/rules.tsv
```

1. `infra/k6/lib/config.js` usa cuentas demo con `Demo12345!`; en staging se pasa por el secreto `DEMO_PASSWORD`, o se reduce el smoke a `smoke@`.
2. ZAP *baseline* es pasivo. `.zap/rules.tsv` marca como `IGNORE` los falsos positivos revisados, justificados en `docs/seguridad/revision-owasp.md`.
3. Confirmar la última versión de las dos acciones antes de fijarlas.
4. En la presentación, cambiar "de forma programada" por "bajo demanda durante la ventana de staging".

### 2.8 Script de indicadores · **Suyco**

`infra/metrics/ci-metrics.sh` (bash + `gh` + `jq`). Los datos del CI cubren **todo el semestre** porque viven en GitHub:

```bash
gh run list -R MiguelGironAltamirano/taller-web --workflow CI --branch dev -L 200 \
  --json conclusion,createdAt,updatedAt \
| jq '[.[] | select(.conclusion != "cancelled")
       | {ok: (.conclusion == "success"),
          min: (((.updatedAt | fromdate) - (.createdAt | fromdate)) / 60)}]
      | {runs: length,
         success_rate: (100 * (map(select(.ok)) | length) / length),
         median_min: (map(.min) | sort | .[length/2|floor])}'
```

Agregar p90 de duración y un parámetro de rango de fechas.

---

## Fase 3 — Staging actual: *Wait for CI* y simulacros (ya, mientras viva la prueba)

**Depende de:** 1.2, 1.3 y, para cada simulacro, la tarea de la fase 2 que mide. Si la prueba actual vence antes, esta fase se hace dentro de la ventana (fase 4).

### 3.1 *Wait for CI* y healthcheck · **Angela**

1. Servicios `backend` y `frontend` → Settings → Source → activar **Wait for CI**. Railway solo despliega si todos los checks de GitHub Actions del commit terminan en verde; si no, el despliegue queda *skipped*. Si la opción no aparece, revisar que la app de GitHub de Railway tenga permiso de lectura de *checks*.
2. `backend` → Settings → Deploy → *Healthcheck Path*: `/actuator/health/readiness`. Así Railway **no reemplaza** la versión activa si la nueva no arranca.
3. Variable `LOGGING_STRUCTURED_FORMAT_CONSOLE=logstash` en el `backend` (cuando 2.4 esté en `dev`).
4. Cambiar `RAILWAY_ACTIVE` a `true` mientras duren los simulacros (pedirlo a Miguel) y volver a `false` al terminar.

**Terminado cuando:** un merge a `dev` aparece en Railway esperando al CI y luego desplegándose.

### 3.2 Kuma para los simulacros · **Andre Cuenca**

Como la cuenta B todavía no existe, para los simulacros Kuma corre **en la PC de Andre** con Docker (gratis):

```bash
docker run -d --name uptime-kuma -p 3001:3001 -v uptime-kuma:/app/data louislam/uptime-kuma:1
```

1. Abrir `http://localhost:3001`, crear la cuenta de administrador.
2. Alertas: bot con **@BotFather**, grupo del equipo con el bot, `chat_id`; en Kuma → Settings → Notifications → Telegram, marcar *Default enabled* y pulsar *Test*.
3. Crear los monitores de staging (tabla de 4.3). En la fase 4 se exportan (Settings → Backup) y se importan en la Kuma de la cuenta B.

### 3.3 Simulacros · coordina **Lita**

Avisar al grupo antes de cada uno. Todo en staging.

| # | Simulacro | Responsable | Pasos | Resultado esperado y evidencia |
|---|---|---|---|---|
| 1 | Una prueba no pasa | **Lita** | PR `drill/failing-test` con una aserción falsa a propósito | CI en rojo, merge bloqueado. Captura; cerrar sin fusionar |
| 2 | El build falla | **David Sevan** + Angela | Apuntar temporalmente el `backend` de staging a la rama `drill/broken-build` (Dockerfile roto), sin *Wait for CI* solo para esta prueba, y desplegar | Build fallido; la versión anterior sigue activa y Kuma sigue en verde. Restaurar rama `dev` y *Wait for CI* |
| 3 | La versión nueva no arranca | **David Sevan** + Angela | Igual que 2, con un build que compila pero no arranca | El healthcheck falla y Railway no reemplaza la versión activa. Restaurar |
| 4 | La aplicación se cae | **Andre Cuenca** + Angela | Detener el `backend` de staging; anotar la hora; esperar la alerta; redesplegar | Alerta de caída y de recuperación en Telegram. **Tiempo de detección** = hora de la alerta − hora de la caída (< 2 min) |
| 5 | Error en tiempo de ejecución | **Suyco** + Angela | Detener solo MySQL de staging; hacer una petición a la API; revisar logs | `Salud` en rojo y alerta; en los logs JSON del backend, la línea `ERROR` con la causa. Levantar MySQL |
| 6 | Rollback | **David Sevan** + Angela | Fusionar a `dev` un cambio visible e inofensivo; en Railway → *Deployments*, **Rollback** al despliegue anterior | `/api/v1/system/info` vuelve a mostrar el SHA anterior; medir el tiempo. Luego `git revert` en `dev` |

Cada simulacro gasta poco crédito, pero conviene hacerlos en una o dos sesiones seguidas y revisar *Usage* al terminar.

---

## Fase 4 — Ventana de presentación: levantar staging y producción (P−2 a P−1)

### 4.1 Staging (cuenta A) · **Angela**

- Si la prueba actual **sigue vigente hasta después de P con crédito suficiente** (≥ 3 USD), se reutiliza.
- Si no, se crea una **cuenta de prueba nueva de un integrante real** (Angela con otra cuenta no: debe ser otra persona, por ejemplo Lita o David Sevan) y se levanta staging siguiendo `docs/despliegue-railway.md`, ahora con *Wait for CI*, healthcheck, `LOGGING_STRUCTURED_FORMAT_CONSOLE=logstash` y la cuenta `smoke@` (2.6). Actualizar `APP_URL` del environment `staging` si cambia la URL.

### 4.2 Producción + Kuma (cuenta B) · **Miguel**

**Crear la cuenta de prueba en P−2**, no antes, para que dure toda la ventana.

1. Proyecto `servicios-produccion` con **MySQL**, **backend** y **frontend** desde el repo, rama **`main`**, igual que staging, con *Wait for CI* y healthcheck.
2. Variables del backend, todas **distintas** a las de staging:

   | Variable | Producción |
   |---|---|
   | `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `APP_JWT_SECRET` | nuevas y aleatorias |
   | `APP_FLYWAY_LOCATIONS` | `classpath:db/migration` (**sin datos demo**) |
   | `APP_API_DOCS_ENABLED` | `false` |
   | `APP_AUTH_WEBAUTHN_RP_ID` / `..._ALLOWED_ORIGINS` | dominio de producción / `https://<dominio de producción>` |
   | `LOGGING_STRUCTURED_FORMAT_CONSOLE` | `logstash` |
   | `APP_BOOTSTRAP_ADMIN_EMAIL` / `..._PASSWORD` | solo para el primer arranque; luego cambiar la contraseña en la app y borrar la variable |
   | Resto | como staging (`docs/despliegue-railway.md` §5) |

3. Dominio público solo en `frontend`.
4. Cuarto servicio: **Uptime Kuma** desde la plantilla de Railway, con volumen. Andre importa el respaldo de 3.2 y crea su cuenta.

### 4.3 Monitores definitivos · **Andre Cuenca**

Para **staging** y **producción**:

| Monitor | Tipo | Destino | Condición | Intervalo |
|---|---|---|---|---|
| Web | HTTP(s) | `https://<host>/` | código 200 | 60 s |
| API | HTTP(s) – Keyword | `https://<host>/api/v1/system/info` | contiene `"name":"servicios"` | 60 s |
| Salud | HTTP(s) – Keyword | `https://<host>/healthz` | contiene `"UP"` | 60 s |
| Certificado | opción del monitor Web | *Certificate Expiry Notification* | aviso antes de que venza el HTTPS | diaria |

En todos: **Retries = 1**, *Heartbeat Retry Interval* = 30 s → detección en ~90 s (< 2 min) sin falsas alarmas por un error aislado. Opcional: *Status Page* con los monitores de producción para mostrar en la demo.

### 4.4 Release a producción · **Miguel**

1. `RAILWAY_ACTIVE=true`.
2. PR `dev` → `main` titulada `chore(release): v1.0.0`, CI en verde, aprobación, merge.
3. Railway espera el CI de `main` y despliega; `Verify deployment` confirma el SHA.
4. Tag `v1.0.0` y *GitHub Release*.

**Terminado cuando:** producción responde con el SHA de `main`, `/v3/api-docs` da `404`, no hay usuarios demo, el administrador inicial entra y los 8 monitores están en verde.

### 4.5 Calidad sobre staging · **Lita**

Ejecutar `Staging quality` a mano (*Run workflow*) al inicio de la ventana y otra vez antes de presentar. Guardar artefactos y tabla de hallazgos de ZAP.

---

## Fase 5 — Ventana de observación y demo (P−1 a P)

| Quién | Qué |
|---|---|
| **Andre Cuenca** | Kuma midiendo 7 días seguidos; captura diaria del panel |
| **Angela** | Revisar *Usage* de la cuenta A cada dos días |
| **Miguel** | Revisar *Usage* de la cuenta B cada dos días |
| **Lita** | Ensayo de la demo: merge a `dev` → espera del CI → despliegue → Kuma en verde |

Si a una cuenta le queda menos de 1 USD, avisar al grupo: se apaga primero lo menos importante (por ejemplo, staging después de la demo).

---

## Fase 6 — Cierre (después de P)

### 6.1 Apagar todo · **Angela** (cuenta A) y **Miguel** (cuenta B)

1. Exportar lo que falte: capturas de Kuma, logs relevantes, *Usage* final de cada cuenta.
2. Eliminar ambos proyectos con sus volúmenes.
3. `RAILWAY_ACTIVE=false`.

### 6.2 Documentación · **Angela**

- `docs/despliegue-railway.md`: despliegue oficial con dos cuentas (staging y producción), *Wait for CI*, healthcheck, variables sin secretos, rollback, cómo levantar y apagar.
- `docs/fase-1/04-arquitectura.md` §8: Railway en lugar de Dokploy; "despliegue tras CI en verde".
- `docs/fase-3/evidencias.md`: reemplazar *Despliegue con Dokploy (pendiente)* por el estado real.

### 6.3 Indicadores · **Suyco**

| Indicador | Fuente | Periodo |
|---|---|---|
| Duración del pipeline (mediana y p90) | `ci-metrics.sh` | Todo el semestre |
| Tasa de éxito del CI (%) | `ci-metrics.sh` | Todo el semestre |
| Tiempo de despliegue | "Deployed … in N s" de `Verify deployment` | Fase 3 y ventana |
| Disponibilidad (%) | Kuma | Ventana de 7 días |
| Tiempo de detección | Simulacros 4 y 5 + incidentes de Kuma | Fase 3 y ventana |

### 6.4 Evidencias, informe y presentación · **Lita**

1. `docs/automatizacion/evidencias.md`: una sección por automatización y otra por simulacro.
2. Informe: problema, objetivos (¿se cumplieron los tres específicos?), flujo, indicadores, **justificación de Railway y de las dos cuentas de prueba** (costo cero, mismas capacidades que Dokploy), limitaciones (disponibilidad medida en una ventana de 7 días, ZAP y k6 bajo demanda, estrés solo en local) y trabajo futuro.
3. Correcciones de la presentación:

| Diapositiva | Corrección |
|---|---|
| Portada | Integrantes del curso: David Sevan, Miguel, Angela, Lita, Andre Cuenca, Suyco |
| *Contexto* | "MySQL en Railway con volumen" en lugar de "VPS propia con Docker" |
| *Del proceso actual al automatizado* y *Objetivos* | "Railway despliega" en lugar de "Dokploy despliega" |
| *CI/CD flujo* | "GitHub Actions y Railway"; nodo 4: "Railway espera el CI en verde y despliega" |
| *Qué hace el pipeline* | 3 jobs (backend, frontend, smoke + E2E); `pnpm audit`; CodeQL y Dependabot |
| *Dokploy: del merge al servicio en línea* | Pasa a *Railway*: Wait for CI → build → arranque con healthcheck → HTTPS; "Si la versión falla: Rollback desde Deployments" |
| *Pirámide de pruebas* | Añadir E2E (Playwright); carga y seguridad "bajo demanda sobre staging" |
| *Las pruebas deciden* y *Avance* | Cifras reales (83 backend, 51 frontend, 11 E2E; recontar antes de presentar) |
| *Uptime Kuma* | Salud vía `/healthz`; Telegram con 1 reintento de 30 s |
| *Logs* y *Control de excepciones* | Railway en lugar de Dokploy |
| *Avance y cronograma* | Estado final e indicadores reales |

---

## 7. Checklist

**Ya**
- [ ] 1.1 Accesos al repo para Andre Cuenca y Suyco — Miguel
- [ ] 1.2 Vencimiento y crédito de la prueba actual; PR environments apagados — Angela
- [ ] 1.3 Protección de `dev` y `main` — Miguel
- [ ] 1.4 Environments y `RAILWAY_ACTIVE` — Miguel
- [ ] 2.1 Commit en `/api/v1/system/info` — David Sevan
- [ ] 2.2 `verify-deploy.yml` — David Sevan
- [ ] 2.3 Administrador inicial de producción — Miguel
- [ ] 2.4 Logs JSON — Suyco
- [ ] 2.5 `/healthz` — Andre Cuenca
- [ ] 2.6 `smoke.sh` parametrizado — Lita
- [ ] 2.7 `staging-quality.yml` — Lita
- [ ] 2.8 `ci-metrics.sh` — Suyco

**Mientras viva la prueba actual**
- [ ] 3.1 *Wait for CI* y healthcheck en staging — Angela
- [ ] 3.2 Kuma local con alertas por Telegram — Andre Cuenca
- [ ] 3.3 Simulacros 1–6 con evidencia — Lita, David Sevan, Andre Cuenca, Suyco, Angela

**Ventana (P−2 a P)**
- [ ] 4.1 Staging listo para la ventana — Angela
- [ ] 4.2 Cuenta B: producción + Kuma — Miguel
- [ ] 4.3 8 monitores en verde — Andre Cuenca
- [ ] 4.4 Release `v1.0.0` — Miguel
- [ ] 4.5 k6 + ZAP sobre staging — Lita
- [ ] 5 Observación de 7 días y ensayo de demo — Andre Cuenca, Angela, Miguel, Lita

**Después de P**
- [ ] 6.1 Proyectos eliminados — Angela, Miguel
- [ ] 6.2 Documentación de despliegue — Angela
- [ ] 6.3 Indicadores — Suyco
- [ ] 6.4 Evidencias, informe y presentación — Lita

## 8. Riesgos

| Riesgo | Mitigación |
|---|---|
| La prueba actual vence antes de terminar los simulacros | Revisarlo ya (1.2); si vence, los simulacros pasan a la ventana |
| Se acaba el crédito durante la ventana | Crear la cuenta B en P−2, no antes; solo k6 smoke contra staging; revisar *Usage* cada dos días |
| Una cuenta nueva no puede conectar el repositorio | Hacerlo con tiempo en P−2; Miguel, como dueño, autoriza la app de GitHub de Railway |
| *Wait for CI* no aparece | Revisar permisos de la app de GitHub de Railway; alternativa: desplegar con el CLI de Railway desde un workflow, con un token de proyecto en *GitHub Secrets* |
| `verify-deploy.yml` no se dispara | Está fuera de la rama por defecto; ver nota de 2.2 |
| Andre Cuenca o Suyco no conocen el proyecto | 1.1 y guía de levantamiento; revisión de sus PRs por Miguel o David Sevan |
| Alguien cambia la contraseña de cuentas usadas por pruebas | Cuenta `smoke@` dedicada (2.6) |
| Uso de cuentas falsas para alargar pruebas | Prohibido: cada cuenta es de un integrante real |
| Fuga de secretos | Solo en Railway, Kuma y GitHub Secrets; rotar si se exponen |
