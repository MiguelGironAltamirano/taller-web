# Taller Web — Sistema Web Inteligente para la Gestión Integral de Servicios Universitarios

Monorepo del proyecto del curso Taller de Construcción de Software Web (UNMSM).

## Estructura

- `backend/` — API REST (Spring Boot, Java 25).
- `frontend/` — aplicación web (React + TypeScript).
- `infra/` — Docker Compose y configuración de despliegue.
- `docs/` — enunciado, especificaciones, planes e informes.

## Documentación

- [Estado del cierre técnico](docs/calidad/estado-cierre.md): cambios, verificaciones y pendientes reales de la entrega.
- [Informe consolidado de pruebas y cierre](docs/calidad/informe-validacion-tecnica.md): resultados vigentes de ambos trabajos, correcciones, evidencias y condiciones de publicación.
- [Manual de usuario](docs/manual/manual-de-usuario.md) y [manual técnico general](docs/manual/manual-tecnico.md).
- [Observabilidad](docs/manual/observabilidad.md): métricas, trazas y demostración reproducible.
- [Pruebas con usuarios](docs/calidad/protocolo-pruebas-usuario.md): protocolo y registro pendientes de ejecución humana.

- [Guía de levantamiento](docs/guia-levantamiento.md): cómo clonar, configurar y ejecutar el proyecto.
- [Plan del equipo](plan/README.md): módulos, cronograma y planes individuales.

## Requisitos

- [mise](https://mise.jdx.dev) (instala Java 25 y Node 24 según `mise.toml`).
- Docker con Docker Compose.
- pnpm (vía `corepack enable`).

## Desarrollo local

```bash
mise install
(cd backend && ./mvnw spring-boot:test-run)   # backend con MySQL en Testcontainers
(cd frontend && pnpm install && pnpm dev)    # frontend en http://localhost:5173
```

### Solo el frontend, con cuentas de ejemplo

Si no quieres levantar el backend, usa la API simulada:

```bash
(cd frontend && pnpm install && pnpm dev:mocks)
```

El login muestra cuentas de ejemplo para entrar con cada rol (contraseña `Demo12345!`): `lquispe@` (solicitante), `cmendoza@` (técnico), `avillanueva@` (supervisora) y `rsalazar@` (administrador), todas `@unmsm.edu.pe`. Los datos viven en memoria y se reinician al recargar. No son las cuentas del backend real; esas están en [`docs/guia-levantamiento.md`](docs/guia-levantamiento.md) y en [`frontend/README.md`](frontend/README.md).

## Ramas

`main` (producción) ← `dev` (staging) ← `feature/<nombre>`.
