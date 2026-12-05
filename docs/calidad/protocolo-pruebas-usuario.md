# Pruebas con usuarios y accesibilidad manual

Este archivo contiene el procedimiento y el formulario de registro, no una segunda versión de los resultados. El [informe consolidado](informe-validacion-tecnica.md) reúne los resultados actuales y el anexo hipotético del ejercicio por perfiles solicitado por la responsable. Las filas manuales siguientes se mantienen sin mediciones hasta que se ejecute esa modalidad.

Estado: **preparadas, pendientes de ejecución humana**. No constituyen evidencia de sesiones realizadas ni sustituyen las pruebas automáticas.

## Preparación

Propuesta: máximo cinco participantes con cuentas ficticias distintas y una persona observadora. Registrar commit servido, ambiente, fecha, navegador y dispositivo. No mostrar datos personales ni credenciales en las grabaciones. La sesión única impide compartir una cuenta simultáneamente.

Distribución propuesta: P1 Ana Martines (solicitante), P2 Jose Quiroga (supervisor), P3 Luis Quispe (técnico), P4 Mateo Rosales (administrador), P5 Pedro Gutierrez (supervisor). Jose Alfaro observa y registra; no constituye un sexto participante. Estos nombres son etiquetas propuestas para el registro y no acreditan asistencia ni ejecución.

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
| Ana Martines (propuesta) | Solicitante / U01 | Por registrar | No ejecutada | No medido | Por observar | Por registrar | Pendiente |
| Jose Quiroga (propuesto) | Supervisor / U02 | Por registrar | No ejecutada | No medido | Por observar | Por registrar | Pendiente |
| Luis Quispe (propuesto) | Técnico / U03 | Por registrar | No ejecutada | No medido | Por observar | Por registrar | Pendiente |
| Ana Martines (propuesta) | Solicitante / U04 | Por registrar | No ejecutada | No medido | Por observar | Por registrar | Pendiente |
| Mateo Rosales (propuesto) | Administrador / U05 | Por registrar | No ejecutada | No medido | Por observar | Por registrar | Pendiente |
| Pedro Gutierrez (propuesto) | Supervisor / U06 | Por registrar | No ejecutada | No medido | Por observar | Por registrar | Pendiente |
| Uno de P1–P5, por designar | Recuperación de conexión / U07 | Por registrar | No ejecutada | No medido | Por observar | Por registrar | Pendiente |

Al ejecutar, sustituir «No ejecutada» por «Completada sin ayuda», «Completada con ayuda» o «Fallida», según lo observado. Medir desde la lectura del objetivo hasta el resultado o abandono, y describir cualquier intervención. Registrar aquí el código común de U01–U04: **pendiente de creación**. En U04, el técnico debe volver a resolver esa misma solicitud antes de que P1 confirme y califique.

Por cada P1–P5 conservar respuesta textual a las cuatro preguntas finales, fecha y referencia a evidencia. No completar respuestas por inferencia de las pruebas técnicas.

| Revisión aparte (Jose Alfaro, propuesto) | Evidencia que debe registrar | Estado |
|---|---|---|
| Solo teclado | Seis flujos de la guía; orden, foco, Escape, retorno y ausencia de trampas | Pendiente |
| NVDA + Chrome | Versiones, seis flujos y lectura de etiquetas, estados, errores y avisos | Pendiente |
| Móvil | 375 px; navegación, formularios, diálogos y ausencia de desbordamiento en los roles | Pendiente |
| Claro y oscuro | 375 y 1440 px; activar ambos temas y comprobar foco, legibilidad y contraste | Pendiente |

Preguntas finales: ¿qué fue confuso?, ¿qué información faltó?, ¿se reconocen estado y responsable?, ¿qué mejorarías primero? Conservar respuestas y capturas sin credenciales. Cada defecto debe incluir pasos y resultado esperado/obtenido.

Cerrar aceptación después de ejecutar, corregir bloqueos críticos/altos y repetir los recorridos afectados. Actualizar el informe de pruebas con resultados reales, fecha y commit. No atribuir resultados ni satisfacción a sesiones que no se ejecutaron.
