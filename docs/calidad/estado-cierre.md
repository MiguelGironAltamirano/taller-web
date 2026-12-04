# Estado del cierre técnico

Fecha: 2026-12-04. Rama `feature/cierre-calidad-observabilidad`, basada en `dev` (`9214613`). El responsable abrirá el PR: no se integra ni se despliega esta rama directamente. Este registro prepara las evidencias para el posterior informe del curso.

## Requisitos y acciones

| Área | Estado y evidencia |
|---|---|
| Cinco módulos mínimos | Ya implementados en la base: autenticación, solicitudes, workflow, dashboard y administración |
| Solicitudes y exportaciones completas | Corregido el truncamiento de 500; páginas secuenciales con cancelación, filtros y rechazo de resultados parciales |
| Búsqueda global | Consulta al escribir; 5 coincidencias del servidor. No descarga toda la base al entrar a cualquier pantalla |
| Métricas y trazas | Instrumentación, acceso protegido y pila Prometheus/Jaeger implementados. El job `metrics and traces` verifica scraping real y exportación de una traza HTTP |
| Logs y monitoreo existentes | Railway revisado en solo lectura: servicios activos, API/health/OpenAPI disponibles, Kuma con tres monitores. No se cambió el despliegue |
| Opciones incompletas | Reportes CSV disponibles; retirado botón PDF sin implementación. Correo no disponible; no se puede activar desde API ni interfaz |
| Rendimiento | Conteos con joins mínimos y paginación de ids implementados; pruebas de filtros/orden/visibilidad. La repetición de k6 sigue pendiente: no hay nuevas cifras de rendimiento |
| Seguridad de dependencias | `undici` actualizado a 8.12.2; auditoría incluye desarrollo. Auditoría local completa: 0 hallazgos. Las alertas de la rama por defecto permanecen hasta integrar la corrección |
| Manuales | Usuario ampliado a los cuatro roles, manual técnico general y operación de observabilidad |
| Pruebas con usuarios/accesibilidad manual | Protocolo listo; ejecución y resultados humanos pendientes |

## Validaciones

- Frontend: tipos, tipos E2E, lint y build aprobados. Suite final local: 420/420 en 55 archivos con 2 workers. Se añade un E2E de búsqueda para verificar también el recorrido contra la API real.
- Una corrida local con muchos procesos agotó el tiempo en dos pruebas previas de usuarios; al limitar concurrencia aprobaron. No se amplió el tiempo límite para ocultar fallos.
- Backend: compilación/package y 385 pruebas locales de dominio/arquitectura/diagnóstico aprobadas. En CI `47429638121`: 680/680 con MySQL, sin fallos ni errores.
- Observabilidad en esa ejecución: job aprobado, scraping autenticado, métricas HTTP, tres reglas válidas y la traza HTTP correspondiente recibida por Jaeger.
- CI: las ramas `feature/**` y `fix/**` ejecutan los checks antes del PR; los despliegues siguen restringidos a `dev`. Consultar la ejecución del commit final para aceptar la rama: un resultado anterior no acredita cambios posteriores.
- La primera prueba de infraestructura detectó una etiqueta Prometheus inexistente; se sustituyó por `v3.16.0` con digest comprobado en Docker Hub. No se registró esa primera ejecución como aprobada.

Los resultados finales del CI se actualizarán al concluir la comprobación. [Seguimiento técnico](../../odd/tasks/cierre-calidad-observabilidad.md).

## Pendientes para terminar la entrega

1. Revisar e integrar el PR con CI completo en verde y revisión de otro integrante.
2. Después de integrar: verificar commit desplegado y flujo por roles en staging. Conectar el collector OTLP en Railway si la demostración de trazas se hará en nube; la pila local es una alternativa reproducible de demostración.
3. Repetir carga/estrés para medir la optimización, registrar entorno/commit y conservar las cifras previas como antecedentes.
4. Ejecutar las [pruebas con usuarios y accesibilidad](protocolo-pruebas-usuario.md), corregir defectos y documentar repetición.
5. Preparar la versión definitiva y definir/configurar el ambiente final separado del staging. El nombre `production` de Railway no demuestra esa separación.
6. Consolidar el informe general de pruebas con resultados reales de funcionalidad, aceptación, usuarios, seguridad, carga y observabilidad; después preparar el informe final, presentación y ensayo de sustentación.

Los documentos de Fase I y evidencias antiguas contienen estados históricos, no pendientes técnicos vigentes. No volver a implementar funciones únicamente porque allí figuraban pendientes.
