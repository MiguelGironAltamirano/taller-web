# Contrato operativo de observabilidad

Fecha: 2026-12-04. Instrumentación con Micrometer, OpenTelemetry y Actuator, acorde a Spring Boot 4.1. No modifica los contratos funcionales ni publica Actuator a través de nginx.

## Respuestas y logs HTTP

Las respuestas `/api/**` incluyen `X-Trace-Id` cuando existe una observación HTTP activa. El identificador tiene 32 caracteres hexadecimales; permite localizar la petición en los logs y, si se exportó, en Jaeger. No contiene identidad ni concede acceso. Un error generado por nginx, antes de alcanzar el backend, no tendrá esta cabecera.

Cada petición registra método, plantilla de ruta (por ejemplo `/api/v1/requests/{code}`), estado y duración en milisegundos. Los logs estructurados incorporan el contexto de trazas. No se registran URL crudas, parámetros, cuerpos, cookies ni cabeceras de autenticación. Una ruta sin controlador se etiqueta `UNMATCHED`.

## Métricas privadas

`GET /actuator/metrics`, `/actuator/metrics/{name}` y `/actuator/prometheus` requieren JWT de administrador. Sin credencial: `401`; con otro rol: `403`. El proxy público solo expone la salud resumida en `/healthz`.

Si `APP_OBSERVABILITY_SCRAPE_ENABLED=true`, **solo** `/actuator/prometheus` usa una cadena independiente de HTTP Basic: usuario técnico `prometheus`, secreto de 32 a 72 caracteres. Esa credencial no sirve para las APIs de negocio ni para los demás endpoints Actuator. El servicio debe permanecer en red privada; en conexiones fuera de esa red se requiere TLS. El secreto llega por variable de entorno o Docker secret (`configtree`), nunca desde el repositorio.

Métricas relevantes: `http.server.requests` (conteos, tiempos y errores por plantilla, método y estado), memoria JVM, CPU y conexiones del datasource. Los histogramas permiten calcular p95 y definir alertas. No se agregan etiquetas de usuario, correo, token o código de solicitud, para evitar exposición y cardinalidad ilimitada.

## Trazas

Las observaciones HTTP generan spans con Micrometer y OpenTelemetry. La exportación OTLP/HTTP es opcional; por defecto está desactivada para no enviar datos a un destino inexistente. Muestreo por defecto: 10%; demo local: 100%. No se afirma instrumentación de cada consulta SQL: los spans actuales describen las peticiones HTTP.

| Variable | Valor por defecto | Uso |
|---|---|---|
| `APP_ENVIRONMENT` | `local` | Etiqueta de métricas |
| `APP_TRACING_SAMPLING_PROBABILITY` | `0.1` | Proporción de trazas muestreadas |
| `APP_TRACING_EXPORT_ENABLED` | `false` | Exportación OTLP |
| `APP_TRACING_OTLP_ENDPOINT` | `http://localhost:4318/v1/traces` | Collector de trazas |
| `APP_OBSERVABILITY_SCRAPE_ENABLED` | `false` | Cuenta de scraping |
| `APP_OBSERVABILITY_SCRAPE_PASSWORD` | vacío | Secreto obligatorio al habilitar scraping |

Referencias oficiales: [tracing](https://docs.spring.io/spring-boot/4.1/reference/actuator/tracing.html), [métricas](https://docs.spring.io/spring-boot/4.1/reference/actuator/metrics.html).
