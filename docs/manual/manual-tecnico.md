# Manual técnico general

Guía de instalación, mantenimiento, pruebas y demostración. Operación cloud: [Railway](../despliegue-railway.md).

## Arquitectura

React/TypeScript se publica con nginx, que sirve la SPA y reenvía `/api/` a Spring Boot. MySQL 8.4 persiste los datos y Flyway aplica migraciones. Cada módulo separa `domain` (reglas), `application` (casos de uso y puertos) e `infrastructure` (controladores y adaptadores). ArchUnit comprueba las dependencias entre capas.

| Módulo | Responsabilidad |
|---|---|
| `auth` | Registro, JWT/cookie, contraseña, passkeys y sesión única |
| `catalog`, `requests` | Catálogos, solicitudes, filtros, borradores y visibilidad |
| `workflow` | Máquina de estados, asignaciones y cierre automático |
| `collaboration`, `notifications` | Comentarios, archivos y notificaciones internas |
| `satisfaction` | Calificación de solicitudes confirmadas |
| `admin` | Usuarios, catálogos, configuración y auditoría |
| `triage`, `dashboard` | Sugerencias por reglas e indicadores |
| `shared` | Seguridad, contratos comunes, errores y observabilidad |

Se usan repositorios/puertos para aislar persistencia, DTOs para entradas y salidas, una máquina de estados para el flujo y eventos para notificaciones. El triage aplica palabras clave; no es un modelo generativo.

## Herramientas y ambientes

Requisitos: JDK 25, Node 24, pnpm según `frontend/package.json` y Docker Compose. La [guía de levantamiento](../guia-levantamiento.md) contiene comandos, variables y cuentas ficticias. `mise.toml`, wrappers y lockfiles fijan las herramientas.

Usar `pnpm install --frozen-lockfile`. `frontend/pnpm-workspace.yaml` es necesario también en Docker: fija la versión parcheada de `undici`. No regenerar el lockfile con otra herramienta.

| Ambiente | Datos y publicación |
|---|---|
| Desarrollo | API local/Compose y seeds ficticios opcionales |
| Pruebas | Testcontainers y Compose desechables, separados de desarrollo |
| Staging | `dev`, publicado por Actions después de las comprobaciones |
| Producción final | Configuración/datos separados por preparar al cerrar el release |

El ambiente Railway revisado se llama `production`, pero funciona como staging y recibe `dev` mediante cargas de Actions. Frontend/backend no tienen el repositorio conectado directamente. Las ramas de trabajo se prueban sin desplegarse; no publicar manualmente sobre staging para saltarse el CI.

## Seguridad

Secretos por entorno o Docker secrets; nunca en Git. JWT de acceso en memoria del navegador; renovación con cookie `HttpOnly`, `Secure`, `SameSite=Strict`. La sesión única invalida la anterior. La autorización se comprueba en el servidor por rol y por propietario, área o asignación.

Las entradas se validan con Bean Validation y esquemas del frontend. SQL parametrizado y órdenes permitidos. Las evidencias tienen límites de cantidad/tamaño y validación de firma. No registrar cuerpos, tokens ni credenciales.

Renovar o cerrar la sesión requiere la cabecera `X-Requested-With: XMLHttpRequest`, incluida por la SPA, para proteger las operaciones basadas en cookie. Los clientes externos deben seguir el [contrato CSRF](../api/contrato-v1.md#protección-de-operaciones-con-cookie-2026-12-04). CORS permite únicamente los orígenes explícitos de confianza. El scraper conserva la protección CSRF predeterminada de Spring y se limita a lectura.

Contratos: [base](../api/contrato-v1.md), [extensiones](../api/ui-extensions.md), [colaboración](../api/collaboration-notifications-v1.md), [passkeys](../api/passkeys-v1.md). Swagger se desactiva con `APP_API_DOCS_ENABLED=false` en producción. El envío de correo no está implementado: solo se acepta `emailNotifications=false`.

## Persistencia y recuperación

Crear migraciones nuevas; no editar las integradas. Producción usa solo `db/migration`, sin seeds demo. Para una base vacía, usar el bootstrap del administrador documentado; cambiar la contraseña y retirar sus variables después.

Conservar volúmenes de MySQL y evidencias. Preparar y verificar respaldos de ambos antes de cambiar esquema/infraestructura; restaurar primero en un ambiente separado. Un rollback de imagen no revierte automáticamente el esquema ni recupera archivos. No ejecutar `down -v` sobre datos que se quieran conservar; los scripts de prueba sí eliminan sus volúmenes desechables.

La lectura de solicitudes cuenta y pagina identificadores antes de agregar los datos relacionados. Los reportes recorren todas las páginas; no tienen una instantánea transaccional ante cambios simultáneos. Las mediciones k6 y sus entornos se conservan en el [informe de carga](../calidad/informe-pruebas-carga.md); no comparar porcentajes de mejora entre máquinas diferentes.

## Validación y publicación

Backend: `cd backend` y `./mvnw -B verify`. Requiere Docker para Testcontainers.

Frontend, desde `frontend/`:

```bash
pnpm lint
pnpm typecheck
pnpm typecheck:e2e
pnpm test
pnpm build
pnpm audit --audit-level=high
```

Desde la raíz:

```bash
bash infra/e2e.sh
bash infra/observability/smoke.sh
```

El CI ejecuta backend, frontend, E2E y métricas/trazas. Solo publica en `push` a `dev` cuando los jobs requeridos aprueban. Verifica el commit con `/api/v1/system/info` y ejecuta el smoke remoto. El PR necesita revisión humana según el acuerdo del equipo.

## Operación

[Observabilidad](observabilidad.md) explica Prometheus, Jaeger, seguridad del scraping, métricas HTTP/JVM, reglas y `X-Trace-Id`. `/healthz` resume salud; no demuestra todos los flujos funcionales. Uptime Kuma aporta alertas de disponibilidad.

Los [simulacros](../automatizacion/evidencias.md) registran una limitación de Railway: el volumen de evidencias puede impedir conservar la instancia previa durante un despliegue; un arranque fallido causa indisponibilidad hasta recuperar una versión válida. No prometer despliegues sin interrupción.

Detalle adicional: [manual de solicitudes](tecnico-catalog-requests.md) y [manual de usuario](manual-de-usuario.md).
