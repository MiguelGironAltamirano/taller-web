# Estado del cierre técnico

Fecha: 2026-12-04. Rama `feature/cierre-calidad-observabilidad`, basada en `dev` (`9214613`). La rama se integró a `dev` el 2026-12-04 con la PR #86 (commit de merge `d7d7621`; CI y CodeQL en verde). La única aprobación registrada en la PR es la del autor de la rama, no la de otro integrante. Este registro prepara las evidencias para el posterior informe del curso.

## Requisitos y acciones

| Área | Estado y evidencia |
|---|---|
| Cinco módulos mínimos | Ya implementados en la base: autenticación, solicitudes, workflow, dashboard y administración |
| Solicitudes y exportaciones completas | Corregido el truncamiento de 500; páginas secuenciales con cancelación, filtros y rechazo de resultados parciales |
| Búsqueda global | Consulta al escribir; 5 coincidencias del servidor. No descarga toda la base al entrar a cualquier pantalla |
| Métricas y trazas | Instrumentación, acceso protegido y pila Prometheus/Jaeger implementados. El job `metrics and traces` verifica scraping real y exportación de una traza HTTP |
| Logs y monitoreo existentes | Railway revisado en solo lectura: servicios activos, API/health/OpenAPI disponibles, Kuma con tres monitores. No se cambió el despliegue |
| Opciones incompletas | Reportes CSV disponibles; retirado botón PDF sin implementación. Correo no disponible; no se puede activar desde API ni interfaz |
| Rendimiento | Carga y picos aprobados; estrés encuentra saturación desde 150–200 usuarios y recupera con p95 82,98 ms, sin errores. Medición completada y límites conservados en el informe de validación |
| Seguridad de dependencias | `undici` actualizado a 8.12.2; auditoría incluye desarrollo. Auditoría local completa: 0 hallazgos. Las alertas de la rama por defecto permanecen hasta integrar la corrección |
| SAST y CSRF | Siete alertas iniciales corregidas; CodeQL posterior con 0 alertas abiertas en la rama. Operaciones con cookie protegidas y scraper limitado a lectura |
| Manuales | Usuario ampliado a los cuatro roles, manual técnico general y operación de observabilidad |
| Pruebas con usuarios/accesibilidad manual | Protocolo listo; ejecución y resultados humanos pendientes |

## Validaciones

- Frontend: tipos, tipos E2E, lint y build aprobados. Suite local y CI: 421/421 en 55 archivos; local con 2 workers.
- Una corrida local con muchos procesos agotó el tiempo en dos pruebas previas de usuarios; al limitar concurrencia aprobaron. No se amplió el tiempo límite para ocultar fallos.
- Backend: 388 pruebas locales sin Docker. En [CI 47436647058](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47436647058), código `bd6cdb7`: 687/687 con MySQL, sin fallos, errores ni omisiones; frontend, 38 recorridos E2E y métricas/trazas aprobados.
- Observabilidad en esa ejecución: scraping autenticado, métricas HTTP, tres reglas válidas y la traza HTTP correspondiente recibida por Jaeger. Las pruebas intensivas se ejecutan en pilas desechables separadas.
- [CodeQL 47436647066](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47436647066): ambos lenguajes aprobados y 0 alertas abiertas en la rama. [Staging quality 47434945600](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47434945600): disponibilidad, carga de lectura y ZAP aprobados sobre el staging existente `9214613`.
- CI: las ramas `feature/**` y `fix/**` ejecutan los checks antes del PR; los despliegues siguen restringidos a `dev`. Consultar la ejecución del commit final para aceptar la rama: un resultado anterior no acredita cambios posteriores.
- La primera prueba de infraestructura detectó una etiqueta Prometheus inexistente; se sustituyó por `v3.16.0` con digest comprobado en Docker Hub. No se registró esa primera ejecución como aprobada.

Resultados, alcance y límites: [informe de validación técnica](informe-validacion-tecnica.md). [Seguimiento técnico](../../odd/tasks/cierre-calidad-observabilidad.md). Tras la integración, el staging de Railway sirve `d7d7621` (`/api/v1/system/info` y `/healthz` comprobados el 2026-12-04); los recorridos por rol en ese despliegue siguen pendientes.

## Pendientes para terminar la entrega

1. ~~Integrar el PR con CI completo en verde~~ Hecho (PR #86). Pendiente: revisión de otro integrante, o dejar constancia de que el equipo acepta la excepción.
2. Commit desplegado verificado (`d7d7621`). Pendiente: flujo por roles en staging, persistencia tras reinicio, revisión de logs y de Uptime Kuma, y guardar la evidencia con fecha. Conectar el collector OTLP en Railway si la demostración de trazas se hará en nube; la pila local es una alternativa reproducible de demostración.
3. Ejecutar las [pruebas con usuarios y accesibilidad](protocolo-pruebas-usuario.md), corregir defectos y documentar repetición.
4. Preparar la versión definitiva y definir/configurar el ambiente final separado del staging. El nombre `production` de Railway no demuestra esa separación.
5. Añadir los resultados humanos y del despliegue al informe técnico de pruebas; después preparar el informe final, presentación y ensayo de sustentación.

Los documentos de Fase I y evidencias antiguas contienen estados históricos, no pendientes técnicos vigentes. No volver a implementar funciones únicamente porque allí figuraban pendientes.
