# Informe de validación técnica del cierre

Fecha: 2026-12-04. Código verificado: `bd6cdb7767fdaf73cfa904145878995d8b24681a`, en `feature/cierre-calidad-observabilidad`. Este documento reúne resultados técnicos para el informe del curso; la aceptación humana continúa pendiente.

## Alcance y entorno

Se revisaron los cinco módulos mínimos del enunciado, los contratos, las pruebas y la operación disponible. La rama incorpora correcciones de colecciones/exportaciones, búsqueda, consultas SQL, opciones sin implementación y seguridad; añade métricas/trazas y una demostración reproducible con Prometheus y Jaeger.

Las pruebas de API usan MySQL real mediante Testcontainers. Los recorridos Playwright y las pruebas k6 usan imágenes de producción de nginx, backend y MySQL en pilas Compose desechables. Carga, estrés y picos corren en runners separados; no se ejecutan contra Railway ni comparten los datos de desarrollo.

## Resultados automáticos

| Comprobación | Resultado | Evidencia y límite |
|---|---|---|
| Backend completo | 687 pruebas; 0 fallos, errores u omisiones | [CI 47436647058](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47436647058), job backend; incluye dominio, arquitectura y API con MySQL |
| Frontend | 421 pruebas en 55 archivos; tipos, lint y build aprobados | Mismo CI; incluye regresiones de más de 500 registros, errores parciales, búsqueda y opciones disponibles |
| Funcional/aceptación automatizada | 38 recorridos Playwright aprobados | Job `smoke and e2e`, contra API real; incluye flujos por roles, búsqueda y comprobaciones axe. No sustituye aceptación con participantes |
| SAST | CodeQL Java y JS/TS aprobados; 0 alertas abiertas en esta rama | [CodeQL 47436647066](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47436647066); consulta de alertas después de completar ambos análisis |
| Dependencias frontend | Auditoría completa: ninguna vulnerabilidad conocida | `pnpm audit --audit-level=high` incluye herramientas de desarrollo. Las alertas de la rama por defecto no se cierran hasta integrar los cambios |
| Métricas y trazas | Scraping autenticado, métricas HTTP, tres reglas válidas y exportación de una traza HTTP comprobados | Job `metrics and traces`; el mismo `X-Trace-Id` se encuentra en Jaeger. Pila aislada, no collector instalado en Railway |
| Carga | Aprobada: 12.933 peticiones, 0 errores, checks 100 % | [Performance 47436646987](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47436646987); login p95 78,38 ms; listado p95 56,37 ms y p99 139,57 ms; contadores p95 23,45 ms |
| Picos | Aprobada: 18.417 peticiones, 0 errores, checks 100 % | Mismo workflow; listado durante pico p95 590,22 ms; recuperación con 10 usuarios p95 56,19 ms |
| Estrés | Recuperación aprobada: 79.639 peticiones, 0 errores, checks 100 % | Mismo workflow; recuperación con 20 usuarios p95 82,98 ms. Hay saturación desde el tramo de 150–200 usuarios: p95 1.269,74 ms y 1.689,03 ms al sostener 200 |

La validación local adicional aprobó 388 pruebas de backend sin Docker y los siete controles de los scripts de rendimiento. Esas 388 forman parte de la suite completa; no se suman para inflar el total.

En estrés, k6 terminó con código 99 porque tres umbrales de latencia de carga alta/bajada superaron 1 s. El criterio documentado desde el diseño de la prueba exige aprobar la recuperación, no ocultar la saturación: p95 < 500 ms y errores < 1 % al volver a 20 usuarios. Ambos aprobaron. Los umbrales fallidos y el código original permanecen en la evidencia; no se ampliaron sus límites.

Resultados y entornos: [informe de carga, §7](informe-pruebas-carga.md#7-repetición-de-cierre-2026-12-04) y [evidencia JSON](../automatizacion/resultados/cierre-2026-12-04.json). Se usaron 20.066 solicitudes en cada pila. Los runners tienen 4 CPU virtuales y unos 16 GB de RAM; sus procesadores difieren. Estas cifras no demuestran una mejora porcentual frente a la máquina de noviembre ni la capacidad del Railway desplegado.

## Seguridad comprobada

La primera ejecución de CodeQL notificó siete alertas. Se corrigieron la desactivación global de CSRF, la autorización general de métodos del scraper, la lectura de HTML mediante regex y la generación de valores aleatorios de pruebas/mocks. La auditoría posterior no tiene alertas abiertas en la rama; no se descartaron manualmente.

Las pruebas de API comprueban que un formulario simple no pueda renovar o cerrar una sesión, que la cabecera AJAX no pueda suplantarse mediante un parámetro, que los orígenes no autorizados fallen el preflight y que las cuentas de métricas no accedan al negocio. El login rechaza tipos de contenido simples. La cookie mantiene `HttpOnly`, `Secure` y `SameSite=Strict`.

Detalles y fuentes técnicas: [revisión OWASP](../seguridad/revision-owasp.md). El escaneo SAST y la auditoría de pnpm no equivalen a una auditoría de todas las dependencias Maven ni a una prueba de penetración completa.

## Verificación del staging existente

El [workflow 47434945600](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47434945600) aprobó disponibilidad, carga ligera y ZAP baseline sobre `dev`, servido por Railway como `9214613`. La carga de solo lectura realizó 581 peticiones, 0 errores y 727 checks correctos; p95 global 31,93 ms. ZAP registró 0 fallos y 0 avisos nuevos, 4 informativos, 1 regla ignorada con justificación previa y 63 reglas aprobadas.

Es un escaneo pasivo del sitio público; no demuestra cobertura autenticada completa de la API. La rama de cierre todavía no está desplegada. Las consultas públicas posteriores confirmaron `/`, `/healthz`, `/api/v1/system/info` y OpenAPI disponibles; salud `UP` y commit servido sin cambios.

El intento de lanzar ese workflow desde feature fue bloqueado por las protecciones del environment antes de ejecutar pruebas. Se repitió desde `dev`, sin relajar la protección ni desplegar código.

## Fallos encontrados y repetición

| Hallazgo | Corrección y comprobación |
|---|---|
| Colecciones truncadas a 500 o entregadas parcialmente | Pruebas de 1.003 registros, fallo en página posterior, duplicados y cancelación; la colección se completa o se rechaza |
| Precarga global de solicitudes | Búsqueda al escribir, cinco resultados del servidor; regresión y E2E sin precarga al entrar a otras pantallas |
| Imagen Prometheus inexistente | Etiqueta disponible fijada por digest; demostración real de métricas/trazas aprobada |
| Recuperación de picos etiquetada durante la bajada | La primera corrida midió p95 519,95 ms y falló el umbral de 500 ms. Se separó `drop-150-10`, se usó el reloj del escenario y se añadió una regresión de límites; repetición aprobada sin ampliar umbrales |
| Siete alertas SAST | Correcciones y pruebas de seguridad; nuevo análisis con cero alertas abiertas |

Los checks rojos anteriores y las ejecuciones canceladas permanecen como historial. Solo se acepta la versión comprobada; un workflow exitoso anterior no acredita cambios posteriores.

## Aceptación y publicación pendientes

1. Ejecutar las [sesiones con usuarios y accesibilidad manual](protocolo-pruebas-usuario.md); registrar resultados reales, corregir defectos y repetir. No hay resultados de participantes ni NVDA que permitan darlas por aprobadas.
2. Revisión por otro integrante, PR e integración en `dev`, a cargo del responsable según el acuerdo del equipo.
3. Después de integrar, verificar commit desplegado, flujos por roles y persistencia en staging. Para demostrar trazas en nube, conectar y verificar el collector OTLP; la pila aislada ya permite la demostración técnica.
4. Preparar la versión definitiva y el ambiente final separado del staging. El environment llamado `production` en Railway está desempeñando el papel de staging.
5. Completar con esos resultados el informe del curso, la presentación y el ensayo de la demostración integral.

Este estado no permite afirmar todavía que la entrega completa esté cerrada. El [estado de cierre](estado-cierre.md) distingue lo implementado de los pasos humanos y de publicación.
