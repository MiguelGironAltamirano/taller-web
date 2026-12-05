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

## Demo local ejecutada — 2026-12-04

**Resultado: aprobada para la demostración local de observabilidad.** Entorno Windows 11 Pro, WSL 2, Docker Desktop 4.101.0, motor Docker 29.10.1 y Compose 5.8.1. Base del código: `ac615c022466b0bc5912d4de7dec6fd2f4dba1cd` más cambios locales; no es una nueva validación del commit desplegado en Railway. Pila aislada `taller-web-acceptance`, con MySQL y cuentas de demostración.

Interfaces de esta ejecución:

- Aplicación: http://localhost:8090
- Prometheus: http://localhost:9090
- Jaeger: http://localhost:16686

El secreto de scraping se generó fuera del repositorio y se montó como Docker secret. Las interfaces de Prometheus y Jaeger están vinculadas a `127.0.0.1`. La pila queda encendida para mostrarla; no se borraron sus datos.

La imagen local informa `commit: unknown` en `/api/v1/system/info`; la evidencia consigna la base de las fuentes y los identificadores reales de las cinco imágenes. No se usa ese endpoint para atribuirle un commit servido que no expone.

| Punto del enunciado (Fase IV) | Evidencia obtenida |
|---|---|
| Logs | Evento JSON HTTP con ruta, estado, duración, `traceId` y `spanId`; identificador coincidente con respuesta y Jaeger. |
| Métricas | Scraping autenticado UP; métricas HTTP, histogramas y memoria JVM consultables. Sin credenciales, el endpoint interno de métricas devolvió 401. |
| Trazas | Traza `b0502dde2bfcc3a843eb9da5f1cf0562` de `/api/v1/system/info` recibida en Jaeger con cinco spans. |
| Monitoreo | Target `servicios` UP y `/healthz` UP antes y después del incidente. |
| Alertas | `promtool` aprobó las tres reglas; Prometheus las evaluó sin errores. `BackendMetricsUnavailable` pasó por pendiente, firing y recuperación. |
| Identificación de incidentes | Se detuvo solamente el backend de esta pila; Prometheus detectó `up=0` y activó la alerta crítica. Se conservaron hora, etiquetas y estado. |
| Depuración | Petición sin sesión a `/api/v1/me`: 401 con identificador de traza; el mismo identificador se localizó en Jaeger y en un log JSON con `status=401`. El 401 es un rechazo esperado de seguridad. |

Incidente controlado: empezó a las **21:57:12 del 04/12/2026 (Lima)**. La condición de alerta quedó activa a las 21:57:29 y llegó a `firing` después del minuto de espera configurado. Se reinició el backend y, a las **21:59:14**, se había comprobado recuperación del scraping, salud UP y desaparición de la alerta activa. Duración total del ejercicio: aproximadamente **2 min 2 s**; no representa un tiempo de recuperación garantizado en producción. No se modificaron umbrales para obtener el resultado.

Muestra previa al incidente, con tráfico de las pruebas: **2,10 peticiones/s**, **0 respuestas 5xx/s**, **p95 aproximado de histograma 200,64 ms** y **290.385.448 bytes de memoria JVM usada**. Son valores puntuales de la demo sobre una ventana de cinco minutos; no sustituyen el informe de carga. Las reglas de tasa de errores y latencia fueron validadas, pero no se provocó su disparo en este ejercicio.

Evidencia persistida: [resultado JSON](../automatizacion/resultados/demo-observabilidad-2026-12-04.json), [target UP](img/observabilidad-targets.png), [gráfica de peticiones](img/observabilidad-metricas.png), [traza HTTP](img/observabilidad-traza.png), [alerta firing](img/observabilidad-alerta.png) y [alertas inactivas tras recuperar](img/observabilidad-recuperacion.png). Las capturas se inspeccionaron para comprobar su contenido. La gráfica muestra UTC; el relato del incidente usa la hora de Lima.

Para repetir las verificaciones sobre esta pila ya encendida, desde la raíz:

```powershell
python infra/observability/verify-demo.py
```

Durante la exposición, abrir Targets, ejecutar una de las cuatro consultas PromQL de este manual y buscar en Jaeger el identificador registrado. Para mostrar el log de esa misma petición en PowerShell:

```powershell
docker logs taller-web-acceptance-backend-1 2>&1 | Select-String 'b0502dde2bfcc3a843eb9da5f1cf0562'
```

Para repetir además la caída y recuperación, reservando primero esta pila para la demo:

```powershell
python infra/observability/verify-demo.py --exercise-alert
```

El segundo comando detiene y reinicia exclusivamente `taller-web-acceptance-backend-1`, conserva la evidencia en `infra/observability/results/demo-verification.json` y restaura el servicio aunque falle la comprobación de la alerta. No ejecutarlo mientras otra persona usa esta misma pila. Para crear desde cero otra pila desechable sigue disponible `bash infra/observability/smoke.sh`.

Este cierre corresponde a la demo local con Prometheus y Jaeger. No acredita un collector OTLP instalado en Railway, una nueva comprobación de Uptime Kuma ni entrega de avisos por Telegram. Las alertas demostradas se consultan en Prometheus; no tienen un canal externo configurado en esta pila.
