# Pruebas con usuarios y accesibilidad manual

Estado: **preparadas, pendientes de ejecución humana**. No constituyen evidencia de sesiones realizadas ni sustituyen las pruebas automáticas.

## Preparación

Propuesta: una persona por rol con cuentas ficticias distintas y un observador. Esta cantidad no es una exigencia del profesor. Registrar commit servido, ambiente, fecha, navegador y dispositivo. No mostrar datos personales ni credenciales en las grabaciones. La sesión única impide compartir una cuenta simultáneamente.

El observador describe el objetivo sin enseñar los clics. Registra dificultades antes de ayudar. Clasifica cada tarea como completada sin ayuda, con ayuda o fallida. Medir tiempos para analizar usabilidad, sin inventar umbrales obligatorios.

## Recorridos

| ID | Rol | Objetivo | Resultado esperado |
|---|---|---|---|
| U01 | Solicitante | Registrar incidencia con evidencia, omitiendo primero un campo | Corrige la validación, obtiene código y encuentra su solicitud |
| U02 | Supervisor | Evaluar, priorizar y asignar técnico | Reconoce estado, responsable y plazo; el técnico pertenece al área |
| U03 | Técnico | Comentar, iniciar atención y resolver | Encuentra la asignación, describe la solución y se notifica al solicitante |
| U04 | Solicitante | Rechazar; después confirmar otra solución y calificar | Distingue resolución de cierre y encuentra el historial |
| U05 | Administrador | Crear cuenta, consultar catálogos y cambiar plazo de cierre | Comprende contraseña temporal, restricciones y confirmación de guardado |
| U06 | Supervisor | Consultar indicadores y descargar CSV | Interpreta periodo, alcance y datos descargados |
| U07 | Cualquier rol | Recuperarse de un fallo de red controlado | Comprende el mensaje y usa Reintentar; no interpreta el fallo como cero datos |

Usar el mismo código de solicitud en U01–U04. Para U07, usar el navegador o un ambiente aislado; no apagar staging compartido sin coordinarlo.

## Accesibilidad manual

Repetir los seis recorridos de la [guía](guia-accesibilidad.md) solo con teclado y después con NVDA/Chrome. Comprobar foco visible, retorno del foco al cerrar diálogos, nombres de controles, mensajes y ausencia de trampas. Revisar 375 px y 1440 px en claro y oscuro. Axe no sustituye estas comprobaciones.

## Registro

| Participante | Rol/tarea | Dispositivo/navegador | Resultado | Tiempo | Ayuda/dificultad | Defecto | Corrección y repetición |
|---|---|---|---|---|---|---|---|
| Pendiente | — | — | No ejecutada | — | — | — | — |

Preguntas finales: ¿qué fue confuso?, ¿qué información faltó?, ¿se reconocen estado y responsable?, ¿qué mejorarías primero? Conservar respuestas y capturas sin credenciales. Cada defecto debe incluir pasos y resultado esperado/obtenido.

Cerrar aceptación después de ejecutar, corregir bloqueos críticos/altos y repetir los recorridos afectados. Actualizar el informe de pruebas con resultados reales, fecha y commit. No atribuir resultados ni satisfacción a sesiones que no se ejecutaron.
