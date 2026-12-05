# Estado del cierre del proyecto

Actualizado: 2026-12-04. Responsable: AngelaEstrella. Rama de trabajo: fix/cierre-validacion-final, basada en ac615c0.

El [informe consolidado de pruebas y cierre](informe-validacion-tecnica.md) es la fuente principal para resultados, correcciones, accesibilidad, observabilidad y despliegue. El anterior documento de recorrido remite a ese mismo informe.

| Área | Estado actual |
|---|---|
| Correcciones de ambos trabajos | Conservadas, integradas localmente y verificadas juntas |
| Frontend | 425/425 pruebas; tipos, lint y build aprobados |
| Recorridos integrados | 56/56 aprobados contra API y MySQL reales |
| Backend | 687/687 aprobadas con MySQL real; Maven verify BUILD SUCCESS |
| Observabilidad | Demo local aprobada con métricas, logs, trazas, alerta y recuperación |
| Dependencias frontend | Auditoría actual: ninguna vulnerabilidad conocida |
| Ejercicio por perfiles | Guion y datos hipotéticos separados de la evidencia ejecutada, en el informe principal |
| Accesibilidad | Axe, móvil y temas comprobados; no se atribuye una sesión real de NVDA o una revisión manual completa que no se realizó |
| Sitio publicado | Disponible, salud UP; sirve ac615c0 |
| Cambios nuevos en Railway | Aún no publicados |

## Condiciones antes de subir y cerrar el release

1. Validación local concluida: 425 frontend, 687 backend, 56 E2E y tres regresiones de diálogos aprobados; no quedan fallos importantes confirmados en el alcance revisado.
2. Revisar requisitos, resultados y documentación; conservar la separación entre evidencia comprobada y ejemplos hipotéticos.
3. Los cambios están preparados localmente. La publicación permanece detenida hasta resolver los pendientes importantes.
4. Validar el CI de la rama, obtener la revisión del equipo e integrar mediante PR.
5. Comprobar la versión nueva desplegada, flujos autenticados y persistencia; definir el ambiente final y completar presentación y ensayo de demostración.

El cierre local de las correcciones y de la demo no equivale a un release publicado. Los resultados, evidencias y límites completos están en el informe principal.
