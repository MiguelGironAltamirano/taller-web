# Revisión OWASP Top 10 — 2021

**Sistema:** Gestión de solicitudes de servicios universitarios (UNMSM)  
**Revisado contra:** rama `dev`, 2026-11-20  
**Autor:** Lita Huanca

---

## Tabla de controles

| # | Categoría | Control implementado | Evidencia | Riesgo residual |
|---|---|---|---|---|
| A01 | Control de acceso deficiente | `AccessPolicy` define 4 roles (SOLICITANTE, TÉCNICO, SUPERVISOR, ADMINISTRADOR) con reglas framework-free; `canViewRequest` verifica propietario, área del supervisor o técnico asignado. `SecurityConfig` con `@EnableMethodSecurity` requiere autenticación en todas las rutas salvo las públicas declaradas. | `AccessPolicy.java`, `SecurityConfig.java` (l. 46–47), `AuthorizationFailureTests.java` | Bajo |
| A02 | Fallas criptográficas | Contraseñas con `BCryptPasswordEncoder`. JWT firmado con HS256; clave mínima de 32 bytes, validada en arranque (`SecurityConfig.java` l. 93–96). Token de acceso en memoria (15 min); token de renovación en cookie `HttpOnly`, `Secure`, `SameSite=Strict`. HTTPS en el staging temporal de Railway (TLS terminado por la plataforma); producción aún no está desplegada (T1). | `SecurityConfig.java`, `JwtProperties.java`, `infra/.env.example`, `docs/fase-3/evidencias.md` | Bajo |
| A03 | Inyección | Acceso a datos vía Spring Data JPA / JDBC con consultas parametrizadas por diseño del framework. Bean Validation en todos los DTOs de entrada. Archivos subidos validados por magic bytes (`FileTypeValidator.java`): acepta solo JPG (`FF D8 FF`), PNG (`89 50 4E 47…`) y PDF (`25 50 44 46`); rechaza todo lo demás con `400`. | `FileTypeValidator.java`, repositorios `SpringData*Repository.java`, tests `*ApiTests.java` | Bajo |
| A04 | Diseño inseguro | `LoginAttemptLimiter` aplica límite deslizante por IP+email y por email solo, con cálculo atómico (`synchronized`) antes de verificar la contraseña; usa `DUMMY_HASH` para igualar el tiempo de respuesta cuando el email no existe (mitiga timing attack). `AllowedTransitions` impone la máquina de estados de solicitudes. | `LoginAttemptLimiter.java`, `Login.java` (l. 15, 35), `AllowedTransitions.java`, `LoginAttemptLimitTests.java` | Bajo |
| A05 | Configuración de seguridad incorrecta | Cabeceras en nginx (`frontend/security-headers.conf`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, CSP estricta (`default-src 'self'`) y, tras el análisis dinámico con ZAP (ver la sección de abajo), HSTS, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy` y `server_tokens off`. CORS solo permite orígenes explícitos; arranca con excepción si se configura un comodín (`SecurityConfig.java` l. 76–79). Sesión sin estado (stateless JWT). Datos demo nunca en producción (`APP_FLYWAY_LOCATIONS`). | `frontend/nginx.conf`, `frontend/security-headers.conf`, `frontend/src/nginx-headers.test.ts`, `SecurityConfig.java`, `SecurityHeadersAndCorsTests.java`, `infra/.env.example` | Bajo |
| A06 | Componentes vulnerables y desactualizados | Pipeline con `pnpm audit --prod --audit-level=high` en el job `frontend` (CI). CodeQL analiza `java-kotlin` y `javascript-typescript` en cada PR y semanalmente. Dependabot activa PRs semanales para maven, npm, github-actions y docker. | `.github/workflows/codeql.yml`, `.github/dependabot.yml`, `.github/workflows/ci.yml` (l. 46) | Medio — CodeQL ya corrió en la PR #36 con 0 hallazgos (Java 76 reglas, JS/TS 87) y `pnpm audit` pasa; pero Dependabot solo se activa cuando su configuración llegue a `main` (próximo release) y no hay auditoría de dependencias Maven en el CI. |
| A07 | Fallas de identificación y autenticación | Login devuelve siempre `"Credenciales inválidas"` sin importar si el correo no existe, la contraseña es incorrecta o la cuenta está inactiva (no hay enumeración de usuarios). Timing equalizado con `DUMMY_HASH`. Límite de intentos responde `429` con `Retry-After`. Sesión única por usuario (PR #27). Cierre de sesión invalida el token de renovación. Cambio de contraseña requiere la contraseña actual. | `Login.java`, `AuthExceptionHandler.java` (l. 56–59), `LoginAttemptLimiter.java`, `LoginAttemptLimitTests.java` | Bajo |
| A08 | Fallas de integridad de software y datos | Por acuerdo del equipo, todo cambio entra por PR con el CI en verde (`backend`, `frontend`, `smoke and e2e`) y nada entra directo a `dev` ni a `main`; commits con Conventional Commits. El lockfile se instala con `pnpm install --frozen-lockfile` y el wrapper de Maven fija la versión del build. **No hay** firma de commits ni de releases, ni tags todavía, y las acciones de GitHub se referencian por versión (`@v5`), no por SHA. | `.github/workflows/ci.yml`, `docs/fase-1/04-arquitectura.md`, rama y política de PR documentada en `plan/README.md` | Medio — la regla de PR es un acuerdo del equipo: no se pudo comprobar una protección de rama configurada en GitHub (la API respondió `404`). Recomendado: proteger `dev` y `main` exigiendo los checks del CI, y fijar las acciones por SHA (Dependabot las actualiza). |
| A09 | Registro y monitoreo insuficientes | Spring Boot registra en stdout (nivel INFO por defecto); Docker Compose redirige al daemon. `ListAuditEvents` expone el historial de cambios de solicitudes al administrador (`/api/v1/admin/audit`). No hay centralización de logs ni alertas en tiempo real aún (previsto para Fase IV). | `ListAuditEvents.java`, `AuditEvent.java`, `AdminSettingsController.java` | Medio — sin alertas automáticas ante intentos masivos o errores inesperados; el administrador debe revisar el historial manualmente. Se planifica observabilidad en Fase IV. |
| A10 | SSRF | El backend no realiza peticiones HTTP a URLs proporcionadas por el usuario. No se detectan usos de `RestTemplate`, `WebClient`, `HttpURLConnection` ni `URL.openConnection()` en código de producción. Los archivos de evidencia se almacenan en el sistema de archivos local (`APP_EVIDENCES_STORAGE_PATH`). | Revisión de código (`grep` sobre `src/main`), `EvidencesController.java`, `UploadEvidence.java` | Bajo |

---

## Análisis dinámico (DAST) con OWASP ZAP

Además de esta revisión del código, staging se analiza con el **ZAP *baseline*** del workflow `.github/workflows/staging-quality.yml`. Es un análisis pasivo: ZAP recorre el sitio e inspecciona las respuestas, sin atacar. Cualquier alerta hace fallar el job, salvo que `.zap/rules.tsv` la clasifique, y cada clasificación se justifica aquí.

**Primera ejecución (2026-12-02, [ejecución 46835928176](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/46835928176), staging en `d05576e`):** 0 alertas altas o medias; 4 bajas y 5 informativas. Cada una se contrastó con las cabeceras reales de staging (`curl -I`). Reporte: `docs/automatizacion/resultados/zap-staging-2026-12-02.md`.

| ID | Alerta | Riesgo | Decisión | En `rules.tsv` |
|---|---|---|---|---|
| 10035 | Falta `Strict-Transport-Security` | Bajo | **Corregida:** `max-age=31536000`. Staging y producción van por HTTPS; en el stack local por HTTP el navegador la ignora | — (sigue vigilada) |
| 10063 | Falta `Permissions-Policy` | Bajo | **Corregida:** `camera=(), microphone=(), geolocation=(), payment=(), usb=()`. No se restringe `publickey-credentials-*`, que usan las passkeys | — |
| 90004 | Faltan `Cross-Origin-Opener-Policy`, `-Resource-Policy` y `-Embedder-Policy` | Bajo | **Corregidas COOP y CORP** (`same-origin`). **COEP no se envía:** solo sirve para el aislamiento entre orígenes (`SharedArrayBuffer`), que la aplicación no usa, y `require-corp` exigiría cabeceras CORP a todo recurso. Como ZAP agrupa las tres cabeceras en un mismo ID, la alerta solo se puede bajar entera | `INFO` |
| 10049 | Contenido almacenable en caché | Informativo | **Corregida la causa**: ningún archivo enviaba `Cache-Control`, así que el navegador podía mostrar la SPA anterior tras un despliegue. Ahora `index.html` y los archivos sin versión usan `no-cache` (se revalidan) y `/assets/*` (con hash en el nombre) usan `public, max-age=31536000, immutable`. La alerta sigue apareciendo porque esos recursos son almacenables a propósito | `INFO` |
| 10015 | Revisar directivas de `Cache-Control` | Informativo | Igual que 10049: la política de caché es intencional y no hay datos privados en esas respuestas (la API exige JWT y no pasa por esas ubicaciones) | `INFO` |
| 10027 | Comentarios sospechosos | Informativo | **Falso positivo:** la evidencia es código minificado de una dependencia (`…query:e…`), no un comentario con información sensible | `IGNORE` |
| 10109 | Aplicación web moderna | Informativo | No es una vulnerabilidad: ZAP solo avisa que es una SPA | `INFO` |
| 10036, 20020 | Versión de nginx en la cabecera `Server` | Bajo | Solo en el stack local: en staging Railway reemplaza `Server` por `railway-hikari`. **Corregida** igualmente con `server_tokens off` | — |

**Cómo se comprueba:**
- `frontend/src/nginx-headers.test.ts` revisa la configuración (pruebas escritas antes del cambio y vistas en rojo).
- `infra/smoke.sh` revisa las respuestas reales, en el CI y en el job `smoke (staging)` de cada despliegue.
- Una alerta nueva o reaparecida vuelve a hacer fallar el job de ZAP.

## Notas

- **A06 / A08 / A09:** los riesgos residuales medios dependen de pasos fuera del código: el release a `main` (activa Dependabot), la protección de ramas en GitHub y la observabilidad centralizada (Fase IV).
- **A05:** Swagger UI y `/v3/api-docs` son públicos en local y staging (solo describen la API; las operaciones siguen exigiendo JWT) y se desactivan en producción con `APP_API_DOCS_ENABLED=false` (`OpenApiDocsTests`).
- La revisión se realizó con asistencia de IA (Claude Sonnet 4.6 y, en la revisión de la PR #36, Claude Opus 5.5; 2026-11-20). Las afirmaciones de A02, A06 y A08 se corrigieron en esa revisión. Ver `docs/registro-uso-ia.md`.

## Revisión de cierre — 2026-12-04

Se amplió CodeQL a las ramas de trabajo. La ejecución `47434537089` completó el análisis y notificó siete alertas; completar el workflow no equivalía a tener cero hallazgos.

- CSRF: se elimina la desactivación global. Las operaciones basadas en cookie (`refresh` y `logout`) exigen una cabecera AJAX; las peticiones sin ella pasan por la protección CSRF de Spring y se rechazan. CORS permite la cabecera únicamente para orígenes confiables explícitos. Las restantes mutaciones requieren Bearer JWT o JSON; las pruebas verifican que login no acepte los tipos simples de formularios. Prometheus recupera la protección predeterminada y solo autoriza GET.
- Pruebas/frontend: el chequeo CSP ahora analiza HTML con DOMParser en vez de una expresión que podía omitir variantes de etiquetas. Los identificadores E2E usan UUID. El generador de contraseñas del mock usa alfabetos de tamaño potencia de dos y selección uniforme; el generador real del servidor conserva su implementación.
- Dependencias: la auditoría de pnpm incluye desarrollo; `undici` está fijado a la versión corregida mediante el workspace. Las alertas de la rama por defecto requieren integrar la corrección.

La defensa con cabeceras y sus requisitos CORS se contrastaron con [OWASP, prevención CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html#employing-custom-request-headers-for-ajaxapi) y la [configuración CSRF de Spring Security](https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html). Las pruebas de API comprueban que un formulario no pueda renovar o cerrar una sesión ni suplantar la cabecera con un parámetro.

La ejecución `47434945600` comprobó el staging servido por `9214613`: disponibilidad, carga ligera de solo lectura y ZAP baseline aprobados. No acredita todavía la rama de cierre desplegada. El intento `47434732322` desde feature fue rechazado por la protección del environment antes de ejecutar pruebas; no fue un fallo funcional ni se relajó la protección.

Validación posterior sobre `bd6cdb7`: [CodeQL 47436647066](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47436647066) aprobado para ambos lenguajes, con 0 alertas abiertas en la rama consultadas después del análisis. El [CI 47436647058](https://github.com/MiguelGironAltamirano/taller-web/actions/runs/47436647058) aprobó 687 pruebas backend, 421 frontend, 38 recorridos E2E y métricas/trazas. No se descartaron alertas manualmente.
