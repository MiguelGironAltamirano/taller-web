# Informe consolidado de pruebas y cierre

Actualizado: 2026-12-04, hora de Lima. Responsable: AngelaEstrella. Rama de trabajo: fix/cierre-validacion-final, basada en ac615c022466b0bc5912d4de7dec6fd2f4dba1cd con cambios locales.

Este es el informe principal de ambos trabajos revisados. Reúne resultados, correcciones, accesibilidad, observabilidad y estado del despliegue. Los JSON conservan el detalle de las ejecuciones; los manuales explican cómo repetirlas. Los datos hipotéticos del anexo están separados de las comprobaciones ejecutadas.

## 1. Estado actual y resultados principales

**Validación funcional local aprobada. Rama de revisión publicada; integración y despliegue pendientes.** Los cambios están disponibles en fix/cierre-validacion-final, sin modificar dev ni el entorno publicado.

| Comprobación | Resultado actual | Evidencia |
|---|---|---|
| Frontend completo | 425 pruebas aprobadas en 55 archivos, 0 fallos; 195,62 s | Vitest con 2 workers, sin ampliar globalmente el límite de las pruebas |
| Recorridos integrados | 56/56 aprobados, 0 omisiones y 0 reintentos; 296,49 s | [Resultados consolidados](../automatizacion/resultados/aceptacion-local-2026-12-04.json), fase consolidated-final |
| Backend completo | 687/687 aprobadas en 84 clases; 0 fallos, errores u omisiones; Maven verify BUILD SUCCESS en 12 min 57 s | [Resultado completo](../automatizacion/resultados/backend-completo-2026-12-04.json), Java 25 y MySQL real mediante Testcontainers |
| Tipos, lint y build | Aprobados | Tipos de aplicación/E2E, oxlint e imagen de producción del frontend |
| Dependencias frontend | Ninguna vulnerabilidad conocida; 0 críticas, altas, medias o bajas | [Auditoría actual](../automatizacion/resultados/auditoria-frontend-2026-12-04.json), pnpm dentro de la imagen de construcción |
| Observabilidad local | Ocho comprobaciones aprobadas, incluida alerta y recuperación | [Resultado JSON](../automatizacion/resultados/demo-observabilidad-2026-12-04.json) |
| Sitio publicado | Portada, login, salud y versión responden 200; salud UP | [Comprobación pública](../automatizacion/resultados/revision-staging-2026-12-04.json) |

Entorno local: Windows 11 Pro, WSL 2, Docker Desktop 4.101.0, Docker 29.10.1, Compose 5.8.1, Chromium y pila taller-web-acceptance. Se probaron imágenes de producción de nginx/backend y MySQL real. Los secretos locales se generaron fuera del repositorio.

Las ejecuciones que fallaron durante el desarrollo y sus repeticiones permanecen en el JSON. El resultado vigente de los recorridos es la pasada completa de 56/56 posterior a las correcciones, no la suma de pasadas anteriores.

Después de esa pasada se reforzó la navegación de teclado de los diálogos: se repitieron y aprobaron los tres recorridos afectados y las 425 pruebas frontend completas. La pasada de 56 casos y las tres regresiones adicionales están registradas por separado.

## 2. Resultados de U01–U07

Los nombres son perfiles de referencia. Esta tabla describe resultados comprobados del sistema y no atribuye asistencia ni opiniones a personas.

| ID | Perfil y rol | Resultado comprobado |
|---|---|---|
| U01 | Ana Martines, solicitante | Se omite la descripción; aparece la validación accesible. Tras corregirla se adjunta PNG, se genera código, aparece Registrada y la solicitud se encuentra en la lista. |
| U02 | Jose Quiroga, supervisor | La misma solicitud pasa a En evaluación y Asignada; se comprueban prioridad, técnico responsable y plazo. La API dispone de pruebas de restricciones de técnico por área. |
| U03 | Luis Quispe, técnico | Encuentra la asignación, comenta, inicia atención y resuelve describiendo la solución. El solicitante ve la notificación. |
| U04 | Ana Martines, solicitante | Rechaza la solución, vuelve a En atención, recibe una segunda resolución, confirma, califica y consulta el historial. |
| U05 | Mateo Rosales, administrador | Creación de cuenta, contraseña temporal, catálogos y restricciones comprobados; el plazo se guarda y persiste tras recargar. Escape y clic fuera no eliminan la contraseña temporal. |
| U06 | Pedro Gutierrez, supervisor | Indicadores y rangos contrastados con la API. Se descarga y abre el CSV, se comprueban sus valores y las filas de periodo/área. |
| U07 | Ana Martines, solicitante; Jose Alfaro registra el guion | Se verifica mensaje ante fallo, Reintentar y recuperación. Al enviar un comentario sin red, el texto se conserva y puede reenviarse al volver la conexión, sin cerrar un aviso flotante. |

U01–U04 usaron una sola solicitud en la pasada final: **SOL-2026-000110**. La cadena tardó 28,50 s de automatización; ese valor no mide el tiempo de una persona.

## 3. Correcciones de ambos trabajos y decisión de revisión

Se conservaron las correcciones útiles de ambos trabajos y se verificaron juntas.

| Hallazgo | Corrección y estado |
|---|---|
| Listado aparentemente vacío cuando falla la carga; recuperación con totales incoherentes | Error visible antes de los filtros, contadores desconocidos con guion y Reintentar que recupera listado/contadores. Corregido y probado. |
| CSV con un porcentaje distinto del indicador SLA | El reporte se denomina Vencimientos por prioridad y exporta conteos, sin publicar una definición distinta del cumplimiento. El indicador SLA permanece en el dashboard. Corregido y probado. |
| Pérdida de contraseña temporal al pulsar Escape o hacer clic fuera | El diálogo exige cerrar con Entendido. Regresión de navegador de ambas formas de cierre accidental aprobada. |
| Foco que salía del diálogo o intentaba enfocar un control deshabilitado | Se mantiene Tab/Shift+Tab dentro del diálogo, se omiten controles deshabilitados y se restaura el foco al cerrar. Regresiones unitarias y tres recorridos de navegador aprobados, incluida navegación real por teclado en el diálogo de contraseña. |
| Fallo de consulta de técnicos que parece una lista vacía | Mensaje claro, Reintentar y controles deshabilitados hasta disponer de datos. Corregido y probado. |
| Descripción inválida sin atributo accesible | Se informa aria-invalid y se mantiene el error asociado. Corregido y probado. |
| Aviso que tapa Enviar tras un fallo de conexión | Error de envío junto al formulario; conserva texto y describe el error al campo. Reenvío comprobado sin cerrar avisos. Corregido y probado. |
| CSV sin periodo ni área | Se incluyen ambos; exportación deshabilitada mientras la consulta se actualiza o falla. Descarga y contenido comprobados. |
| Prueba de notificaciones dependiente de datos iniciales ya leídos | Cada corrida prepara sus propias asignaciones. Dos repeticiones y pasada completa aprobadas. |
| Artefactos de navegador incluidos en el contexto Docker | Se excluyen test-results y playwright-report. |

Las verificaciones dirigidas incluyeron 17 pruebas de listado/reportes/usuarios y una creación de usuario con Escape/clic fuera; después se ejecutaron las suites completas indicadas en la sección 1.

**Observaciones que requieren una regla de producto antes de considerarse defectos:** confirmar desactivaciones y eliminaciones, o limitar el máximo del plazo de cierre. El contrato permite desactivar usuarios y exige un plazo entero mayor que cero; aceptar 100000 horas no incumple un máximo que no está definido.

El recorrido inicial también propuso miniaturas de evidencias, fechas homogéneas, mayor visibilidad de solución/rechazo, revisar la columna Técnicos de áreas, un aviso general de desconexión y usar fecha de Lima en los nombres de CSV. Son propuestas de experiencia de uso; las observaciones específicas de la API de respuestas prefabricadas no se consideran fallos confirmados del backend real. Se preservó el registro de origen en el [anexo de revisión](../automatizacion/resultados/revision-inicial-perfiles-2026-12-04.json).

## 4. Accesibilidad

| Área | Comprobación disponible | Alcance |
|---|---|---|
| Reglas automáticas WCAG 2.1 A/AA | Axe aprobado en páginas de cuatro roles, login y detalle/historial | Detecta problemas automáticos, no certifica toda la accesibilidad |
| Móvil y escritorio | 16 combinaciones aprobadas: 4 roles × 375/1440 px × claro/oscuro | Tema aplicado, ausencia de desbordamiento de página, axe y capturas |
| Teclado | Tab/Shift+Tab dentro del diálogo de contraseña, Escape, retorno de foco y exclusión de controles deshabilitados comprobados | No se ejecutaron los seis flujos completos exclusivamente con teclado |
| NVDA | Guion de revisión preparado; ejemplo documental en el anexo | No hay una sesión NVDA ejecutada que permita afirmar conformidad |

El [protocolo](protocolo-pruebas-usuario.md) conserva las instrucciones y el registro para ejecutar las verificaciones manuales. La modalidad de ejercicio por perfiles indicada por la responsable se documenta en el anexo; sus datos no se mezclan con métricas observadas.

## 5. Demo de observabilidad: aprobada en local

Se demostraron los siete puntos de Fase IV: logs, métricas, trazas, monitoreo, alertas, identificación de incidentes y depuración.

- Scraping autenticado UP y métricas HTTP/JVM disponibles; acceso interno sin credenciales a métricas rechazado con 401.
- Traza b0502dde2bfcc3a843eb9da5f1cf0562 de system/info recibida en Jaeger, con cinco spans y el mismo identificador en respuesta y log JSON.
- Tres reglas de alerta válidas y saludables. Se detuvo únicamente el backend aislado; BackendMetricsUnavailable llegó a firing y desapareció después del reinicio.
- Incidente iniciado a las 21:57:12 y recuperación comprobada a las 21:59:14, hora de Lima. No se modificaron los umbrales.
- Una respuesta 401 de me se localizó por identificador tanto en Jaeger como en logs.

Muestra puntual previa al incidente: 2,10 peticiones/s, 0 respuestas 5xx/s, p95 aproximado de histograma 200,64 ms y 290.385.448 bytes de memoria JVM. No son un benchmark de capacidad.

[Guion y resultados de la demo](../manual/observabilidad.md#demo-local-ejecutada--2026-12-04), [métricas](../manual/img/observabilidad-metricas.png), [target UP](../manual/img/observabilidad-targets.png), [traza](../manual/img/observabilidad-traza.png), [alerta](../manual/img/observabilidad-alerta.png) y [recuperación](../manual/img/observabilidad-recuperacion.png).

La pila queda encendida: aplicación en http://localhost:8090, Prometheus en http://localhost:9090 y Jaeger en http://localhost:16686. Este resultado no acredita un collector OTLP en Railway ni entrega de notificaciones externas.

## 6. Entorno desplegado y alcance de la publicación

La [URL entregada](https://frontend-production-5ede5076.up.railway.app/login) respondió 200 y mostró los campos de ingreso. Portada, healthz y system/info también respondieron 200; salud UP y commit servido ac615c022466b0bc5912d4de7dec6fd2f4dba1cd. Se inspeccionó una [captura del login publicado](../manual/img/staging-login-2026-12-04.png).

**Las correcciones de esta rama aún no están desplegadas en Railway.** Comprobar que el sitio responde no equivale a verificar allí código que todavía no se ha desplegado. No se alteraron cuentas, datos ni despliegues de Railway en esta revisión.

## 7. Seguridad y rendimiento de referencia

| Área | Evidencia disponible y límite |
|---|---|
| SAST y controles de sesión/CSRF | [CI 47436647058](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47436647058) y [CodeQL 47436647066](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47436647066) sobre bd6cdb7: siete alertas corregidas y análisis posterior sin alertas abiertas. Los cambios de la rama nueva requieren su propio CI. |
| DAST y carga ligera de staging | [Staging quality 47434945600](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47434945600): 581 peticiones, 0 errores; ZAP sin fallos ni avisos nuevos. Escaneo pasivo público, no cobertura autenticada completa. |
| Carga y picos | [Performance 47436646987](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47436646987): carga 12.933 peticiones y picos 18.417, sin errores; recuperación de picos p95 56,19 ms. |
| Estrés | 79.639 peticiones, 0 errores y recuperación con 20 usuarios p95 82,98 ms. Saturación desde 150–200 usuarios; no se oculta el código 99 por umbrales de latencia excedidos. |

Detalles: [informe de carga](informe-pruebas-carga.md), [evidencia de rendimiento](../automatizacion/resultados/cierre-2026-12-04.json) y [revisión OWASP](../seguridad/revision-owasp.md). Los resultados de runners aislados no describen la capacidad garantizada de Railway.

## 8. Anexo del ejercicio por perfiles: datos hipotéticos

**Los tiempos, respuestas y resultados de este anexo son ejemplos hipotéticos para el ejercicio. No proceden de personas ni de una sesión NVDA, no son promedios del mundo real y no se usan para certificar aceptación o accesibilidad.** Cinco perfiles realizan tareas y Jose Alfaro representa al observador.

| Tarea | Perfil | Resultado ilustrativo | Tiempo ilustrativo | Dificultad propuesta |
|---|---|---|---|---|
| U01 | Ana Martines | Completada sin ayuda | 4 min 10 s | Corrige el campo omitido al leer la validación |
| U02 | Jose Quiroga | Completada sin ayuda | 3 min 30 s | Revisa la prioridad antes de asignar |
| U03 | Luis Quispe | Completada sin ayuda | 5 min | Localiza el espacio para describir la solución |
| U04 | Ana Martines | Completada con ayuda | 4 min 40 s | Distinguir Resuelta de Cerrada |
| U05 | Mateo Rosales | Completada sin ayuda | 6 min 20 s | Leer y guardar la contraseña temporal |
| U06 | Pedro Gutierrez | Completada con ayuda | 3 min 10 s | Interpretar periodo y alcance del indicador |
| U07 | Ana Martines | Completada sin ayuda | 1 min 20 s | Reconocer el fallo de red y reintentar |

Respuestas propuestas para los perfiles, sin atribución a participantes reales:

Estas respuestas ilustran dificultades posibles del guion. Varias orientan correcciones ya incluidas; no son una lista de defectos actuales sin resolver.

| Perfil | Confuso | Información que faltaría | Estado y responsable | Primera mejora propuesta |
|---|---|---|---|---|
| Ana Martines | Resolución frente a cierre | Explicación breve de ambas etapas | Reconocibles en detalle | Resaltar la confirmación final |
| Jose Quiroga | Cambio de prioridad frente al plazo | Recordatorio del nuevo vencimiento | Reconocibles en bandeja y detalle | Mantener plazo junto a la asignación |
| Luis Quispe | Comentario frente a solución definitiva | Indicar dónde se guarda cada uno | Reconocibles en la asignación | Destacar la descripción de solución |
| Mateo Rosales | Cierre de la contraseña temporal | Advertencia de que se muestra una vez | Aplicable a las cuentas y roles | Exigir reconocimiento antes de cerrarla |
| Pedro Gutierrez | Rango y alcance del CSV | Periodo y área en el archivo | Reconocibles en indicadores | Conservar contexto al descargar |

Para teclado y NVDA, el ejemplo documental recorre los seis flujos: ingreso/salida, registro, evaluación/asignación, atención/resolución, rechazo/confirmación/calificación y notificaciones. El resultado hipotético esperado es poder completar cada flujo, conservar foco visible, volver al control de origen y escuchar etiquetas, estado y mensajes pertinentes. Esto completa el guion documental; no registra una ejecución manual aprobada.

## 9. Condiciones para cerrar la publicación

1. Validación local concluida: 425 pruebas frontend, 687 backend, 56 recorridos integrados y tres regresiones adicionales aprobados; auditoría sin vulnerabilidades conocidas. No quedan fallos importantes confirmados dentro del alcance revisado.
2. Revisar el conjunto de cambios y este informe, con los resultados hipotéticos claramente separados de los comprobados.
3. La rama fix/cierre-validacion-final está publicada para revisión. Su subida no integra ni despliega los cambios.
4. Ejecutar el CI de la rama, obtener la revisión requerida por el equipo e integrar mediante PR; subir una rama fix no despliega por sí solo.
5. Tras integrar, verificar versión desplegada, recorridos autenticados y persistencia en staging. Definir el ambiente final separado y preparar la presentación/ensayo de la demostración integral.

La demo local y las correcciones comprobadas están terminadas. El release completo de la web depende de estas condiciones; el informe no lo declara publicado ni certificado manualmente.
