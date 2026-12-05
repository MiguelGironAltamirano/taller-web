# Cierre técnico de calidad y observabilidad

Rama: `feature/cierre-calidad-observabilidad`, creada desde `dev` (`9214613`). Autorización del responsable: cambios y commits por partes en esta rama; el responsable abrirá el PR. No integrar ni desplegar esta rama sobre staging.

## Alcance y seguimiento

- [x] Eliminar el truncamiento silencioso de 500 solicitudes en vistas y exportaciones.
- [x] Instrumentar métricas y trazas, con acceso protegido y una pila reproducible de demostración.
- [x] Resolver las opciones visibles sin implementación (PDF y correo).
- [x] Revisar las consultas identificadas en el informe de carga y repetir las mediciones.
- [x] Actualizar manuales, preparar pruebas con usuarios y documentar los pendientes reales.
- [x] Ejecutar las comprobaciones disponibles y publicar la rama de ese cierre técnico.

## Evidencia

2026-12-04: las pruebas nuevas reprodujeron el truncamiento (1.003 registros devolvían 500), la entrega parcial ante un error posterior y los duplicados entre páginas. Tras corregir: 20 pruebas dirigidas aprobadas; frontend completo 417/417, typecheck y lint aprobados. La corrección conserva el límite de página y la autorización existentes; añade cancelación y rechaza colecciones incompletas.

Validación posterior: frontend 420/420 en 55 archivos, tipos y build aprobados; backend local 385 pruebas sin Docker, sin fallos. La ejecución CI `47429638121` aprobó backend (680 pruebas con MySQL), frontend y `metrics and traces` (scraping real con autenticación, métricas HTTP, reglas y la traza correspondiente en Jaeger). Se añade un E2E de búsqueda al commit final; consultar ese CI antes de aceptar la rama.

Cierre sobre código `bd6cdb7`: CI `47436647058` aprobado con 687 pruebas backend, 421 frontend, 38 recorridos E2E y verificación de métricas/trazas. CodeQL `47436647066` aprobado, con 0 alertas abiertas en la rama tras corregir siete alertas iniciales. Performance `47436646987` aprobado según los criterios de cada perfil: carga y picos cumplen sus objetivos; estrés registra saturación a 150–200 usuarios y recupera con p95 82,98 ms, 0 errores. La primera medición de picos detectó una etiqueta de recuperación que incluía la bajada; se corrigió y repitió sin ampliar umbrales. Ver [informe técnico](../../docs/calidad/informe-validacion-tecnica.md) y [evidencia](../../docs/automatizacion/resultados/cierre-2026-12-04.json).

## Dependencias de validación

El CI también se ejecuta al subir ramas `feature/**` y `fix/**`, para validar con Testcontainers y Playwright antes de abrir el PR. Los jobs de despliegue conservan la condición exclusiva de `push` a `dev`; subir esta rama no despliega.

Actualización 2026-12-04: Docker Desktop y WSL 2 ya están operativos. Aprobaron 56/56 recorridos integrados contra API/MySQL reales, 425/425 pruebas frontend y 687/687 pruebas backend en Java 25 con MySQL real; también se ejecutó la demo local Prometheus/Jaeger. Tras reforzar el foco de diálogos aprobaron tres recorridos adicionales. El [informe consolidado](../../docs/calidad/informe-validacion-tecnica.md) reúne ambos trabajos y conserva separados los datos hipotéticos del ejercicio por perfiles y las comprobaciones ejecutadas. La responsable autorizó subir fix/cierre-validacion-final para revisión; sigue sin integrarse ni desplegarse.
