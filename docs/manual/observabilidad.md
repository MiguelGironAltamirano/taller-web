# Operación y demostración de observabilidad

La pila opcional agrega Prometheus y Jaeger a Docker Compose. No modifica el Railway existente. Contratos y seguridad: [observabilidad](../api/observabilidad.md).

## Verificación automática reproducible

Con Docker, Bash, curl, jq y OpenSSL, desde la raíz:

```bash
bash infra/observability/smoke.sh
```

El script crea una pila desechable con contraseñas aleatorias, valida el flujo existente con `infra/smoke.sh`, comprueba que Prometheus puede autenticarse y recolectar métricas HTTP, valida las reglas y busca en Jaeger **la misma traza** que devolvió la cabecera HTTP. Siempre elimina los contenedores y volúmenes de esa pila. No usa la base de desarrollo ni Railway. Evidencia: `infra/observability/results/verification.json`, ignorada por Git y publicada como artefacto en el job `metrics and traces` del CI.

## Pila interactiva para la sustentación

1. Preparar `infra/.env` siguiendo la [guía de levantamiento](../guia-levantamiento.md).
2. Crear un secreto local, sin mostrarlo en consola (PowerShell, desde la raíz):

```powershell
$secretFile = Join-Path $PWD 'infra/observability/.scrape-password'
if (-not (Test-Path -LiteralPath $secretFile)) {
  $bytes = New-Object byte[] 32
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  [IO.File]::WriteAllText($secretFile, ([BitConverter]::ToString($bytes) -replace '-', '').ToLowerInvariant())
}
docker compose -f infra/docker-compose.yml -f infra/observability/compose.yml --env-file infra/.env up -d --build
```

3. Usar la aplicación en el puerto configurado y realizar el flujo de solicitudes.
4. Abrir Prometheus en `http://localhost:9090`: `Status → Targets` debe mostrar `servicios` en `UP`. En `Graph`, consultar:

```promql
sum(rate(http_server_requests_seconds_count{job="servicios"}[5m]))
sum(rate(http_server_requests_seconds_count{job="servicios",status=~"5.."}[5m]))
histogram_quantile(0.95, sum by (le) (rate(http_server_requests_seconds_bucket{job="servicios"}[5m])))
sum(jvm_memory_used_bytes{job="servicios"})
```

5. Abrir Jaeger en `http://localhost:16686`, seleccionar `servicios` y buscar una traza. Alternativamente, copiar `X-Trace-Id` desde la pestaña Network del navegador y buscar ese identificador. Mostrar duración y tags HTTP; contrastar con el log del backend.
6. Mostrar las reglas en Prometheus (`Alerts`). Las alertas de esta pila se consultan en su UI; **no** envían Telegram. Uptime Kuma conserva el monitoreo de disponibilidad y sus notificaciones existentes.

Los puertos de ambas interfaces se publican solo en `127.0.0.1`. Los receptores OTLP y las métricas quedan en la red interna. No abrir estas interfaces sin autenticación a Internet. Jaeger usa memoria transitoria y pierde trazas al reiniciar; exportar capturas antes de apagar. Prometheus conserva hasta 2 días y 256 MB. El muestreo al 100% sirve para la demo, no como valor permanente de producción.

Apagar esta pila sin borrar datos:

```bash
docker compose -f infra/docker-compose.yml -f infra/observability/compose.yml --env-file infra/.env down
```

## Railway después del PR

El pipeline publica únicamente `dev`. Una vez revisado e integrado, el backend tendrá métricas protegidas y correlación HTTP; para conservar trazas hace falta desplegar o conectar un collector OTLP. Configurar las variables del contrato en Railway y verificar la exportación antes de afirmar que está funcionando en nube. No basta con habilitar `tracingEnabled` en la plataforma. Si los collectors tienen otro origen, configurar autenticación y TLS; no incluir tokens en URLs ni en el repositorio.

## Incidentes y evidencias

Registrar hora, síntoma, alerta, commit, `X-Trace-Id`, ruta, estado, duración y acción de recuperación. Distinguir disponibilidad (`/healthz`), saturación (métricas) y causa de una petición (traza/log). Mantener secretos y datos personales fuera de capturas y anexos. El script y las pruebas demuestran integración; las evidencias de producción se toman únicamente después de verificar ese ambiente.
