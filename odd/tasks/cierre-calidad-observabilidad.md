# Cierre técnico de calidad y observabilidad

Rama: `feature/cierre-calidad-observabilidad`, creada desde `dev` (`9214613`). Autorización del responsable: cambios y commits por partes en esta rama; el responsable abrirá el PR. No integrar ni desplegar esta rama sobre staging.

## Alcance y seguimiento

- [x] Eliminar el truncamiento silencioso de 500 solicitudes en vistas y exportaciones.
- [x] Instrumentar métricas y trazas, con acceso protegido y una pila reproducible de demostración.
- [x] Resolver las opciones visibles sin implementación (PDF y correo).
- [x] Revisar las consultas identificadas en el informe de carga (pendiente repetir las mediciones).
- [x] Actualizar manuales, preparar pruebas con usuarios y documentar los pendientes reales.
- [ ] Ejecutar las comprobaciones disponibles y publicar la rama con Conventional Commits.

## Evidencia

2026-12-04: las pruebas nuevas reprodujeron el truncamiento (1.003 registros devolvían 500), la entrega parcial ante un error posterior y los duplicados entre páginas. Tras corregir: 20 pruebas dirigidas aprobadas; frontend completo 417/417, typecheck y lint aprobados. La corrección conserva el límite de página y la autorización existentes; añade cancelación y rechaza colecciones incompletas.

Validación posterior: frontend 420/420 en 55 archivos, tipos y build aprobados; backend local 385 pruebas sin Docker, sin fallos. La ejecución CI `47429638121` aprobó backend (680 pruebas con MySQL), frontend y `metrics and traces` (scraping real con autenticación, métricas HTTP, reglas y la traza correspondiente en Jaeger). Se añade un E2E de búsqueda al commit final; consultar ese CI antes de aceptar la rama.

## Dependencias de validación

El CI también se ejecuta al subir ramas `feature/**` y `fix/**`, para validar con Testcontainers y Playwright antes de abrir el PR. Los jobs de despliegue conservan la condición exclusiva de `push` a `dev`; subir esta rama no despliega.

La máquina no tiene Docker ni JDK en PATH. Se prepara un JDK temporal, fuera del repositorio, para compilar y ejecutar pruebas unitarias. Las pruebas con Testcontainers y los E2E completos necesitan Docker; no se deben registrar como aprobados sin ejecutarlos. Las sesiones con usuarios y lector de pantalla requieren participación humana.
