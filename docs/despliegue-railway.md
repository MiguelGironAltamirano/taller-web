# Despliegue en Railway

Railway sustituye a Dokploy como plataforma de despliegue. La rama `dev` se despliega en staging. La rama `main` (producción) se desplegará en otra cuenta de Railway, con la misma lógica ([arquitectura, §8](fase-1/04-arquitectura.md#8-flujo-de-trabajo-y-despliegue)). Los ambientes usan la prueba gratuita y datos que se pueden descartar.

## Selección de plataforma y costo

Railway permite construir los dos Dockerfiles del monorepo, añadir MySQL con volumen, comunicar los servicios por red privada y publicar solo el frontend con HTTPS. Hace lo que se esperaba de Dokploy sin administrar una VPS. Vercel puede servir el frontend, pero no ejecuta como tal este JAR persistente ni el contenedor MySQL.

Railway indica una prueba de $5 sin tarjeta durante 30 días, con límites de recursos; el consumo real se consulta en **Workspace Settings → Usage**. Antes de crear servicios, comprobar que la cuenta está en Trial y que hay crédito. No contratar Hobby/Pro ni añadir tarjeta. Los servicios y volúmenes activos consumen recursos de la prueba; apagar los ambientes al terminar. Véanse [Free Trial](https://docs.railway.com/pricing/free-trial) y [Pricing](https://docs.railway.com/pricing).

## Staging (cuenta A)

La cuenta de Railway es de Miguel. Es el ambiente de pruebas: sigue la rama `dev` y tiene usuarios de demostración y Swagger. La producción va en otra cuenta (cuenta B).

| Dato (consultado el 2026-12-02) | Valor |
|---|---|
| Prueba gratuita | quedan 19 días (vence hacia el 2026-12-21) |
| Crédito | 4,48 USD de 5 |
| PR environments | desactivados |
| Servicios | `mysql`, `backend`, `frontend` y, mientras duren los simulacros, `uptime-kuma` (en la ventana pasa a la cuenta B) |
| Consumo estimado | unos 2,5 USD por semana encendida, sin contar Kuma |

Reglas:

- La prueba dura 30 días. Al vencer, Railway apaga los servicios y 30 días después borra los datos. Si no alcanza hasta la presentación, staging se levanta en una cuenta nueva una o dos semanas antes.
- Cada cuenta es de un integrante real.
- Backend, frontend y base de datos de un ambiente van en el mismo proyecto, porque la red privada no cruza proyectos.
- Los simulacros se hacen mientras el staging actual siga activo.
- Después de presentar, exportar las evidencias y eliminar el proyecto.

## Arquitectura

```text
Navegador --HTTPS--> frontend (nginx:80) --/api/ por HTTP privado--> backend (Spring:8080)
                                                                  |-- MySQL 8.4:3306, volumen
                                                                  `-- /app/evidences, volumen
```

Solo `frontend` tiene dominio público. La SPA llama `/api/` en el mismo origen; nginx reenvía al backend por `backend.railway.internal`. Así la cookie de renovación `HttpOnly; Secure; SameSite=Strict` funciona sin modificar la autenticación ni abrir CORS. El DNS del proxy se toma de `/etc/resolv.conf` en tiempo de arranque. En Docker Compose el upstream predeterminado continúa siendo `http://backend:8080`.

## Pasos reproducibles

1. En Railway crear un proyecto en una cuenta **Trial**, con un entorno único y sin réplicas adicionales.
2. Añadir **MySQL** con la imagen `mysql:8.4`, volumen en `/var/lib/mysql` y variables `MYSQL_DATABASE=servicios`, `MYSQL_USER=servicios`, `MYSQL_PASSWORD` y `MYSQL_ROOT_PASSWORD` aleatorias. También puede usarse la plantilla si se confirma su versión 8.4. Mantener la base de datos en la red privada, sin TCP Proxy público.
3. Crear el servicio `backend` **sin conectar el repositorio**, con Root Directory `/backend`; Railway usa `backend/Dockerfile`. Puerto 8080, sin dominio público. Adjuntar volumen en `/app/evidences`. El script de arranque asigna el directorio al usuario `app` y luego inicia Java como UID 10001, porque Railway monta el volumen con propietario root.
4. Crear el servicio `frontend`, también sin repositorio, con Root Directory `/frontend`; Railway usa `frontend/Dockerfile`. Puerto 80. Generar un dominio público de Railway y comprobar HTTPS. Configurar `BACKEND_UPSTREAM=http://backend.railway.internal:8080` (o usar la referencia `${{backend.RAILWAY_PRIVATE_DOMAIN}}` para el host). Solo este servicio necesita dominio público.
5. Configurar en `backend` las siguientes variables **dentro de Railway**. Las referencias a MySQL se escriben en el panel de Railway y nunca se guardan en Git. Si el servicio de MySQL tiene otro nombre, ajustar el prefijo de referencia:

   | Variable | Valor en Railway |
   |---|---|
   | `SPRING_DATASOURCE_URL` | `jdbc:mysql://mysql.railway.internal:3306/${{mysql.MYSQL_DATABASE}}` |
   | `SPRING_DATASOURCE_USERNAME` | `${{mysql.MYSQL_USER}}` |
   | `SPRING_DATASOURCE_PASSWORD` | `${{mysql.MYSQL_PASSWORD}}` |
   | `APP_JWT_SECRET` | valor aleatorio de 32 caracteres o más, generado fuera del repositorio |
   | `APP_FLYWAY_LOCATIONS` | `classpath:db/migration,classpath:db/seed-dev,classpath:db/seed-demo` |
   | `APP_EVIDENCES_STORAGE_PATH` | `/app/evidences` |
   | `APP_AUTH_REFRESH_COOKIE_SECURE` | `true` |
   | `APP_CORS_ALLOWED_ORIGINS` | vacío |
   | `LOGGING_STRUCTURED_FORMAT_CONSOLE` | `logstash`: una línea JSON por evento en los logs. Railway no lee `docker-compose.yml`, así que se configura aquí |
   | `APP_AUTH_WEBAUTHN_RP_ID` | dominio público del `frontend`, sin `https://` ni puerto (en staging, `frontend-production-5ede5076.up.railway.app`) |
   | `APP_AUTH_WEBAUTHN_ALLOWED_ORIGINS` | el mismo dominio con `https://`. Una passkey solo funciona en el dominio donde se creó: si cambia, actualizar ambas variables |
   | `APP_BOOTSTRAP_ADMIN_EMAIL` | vacío en demo; en producción sin seeds, el correo `@unmsm.edu.pe` del primer administrador (se crea solo si no existe ninguno) |
   | `APP_BOOTSTRAP_ADMIN_PASSWORD` | vacío en demo; en producción, contraseña inicial (8 a 72 caracteres, letras y números). Cambiarla en la aplicación y eliminar ambas variables tras el primer arranque |

   La ubicación `seed-dev` crea los usuarios de [la guía, §6](guia-levantamiento.md#6-usuarios-de-demostración) y `seed-demo` crea solicitudes de ejemplo. **No usar esos seeds en producción.** La imagen del backend incluye la comprobación de salud `/actuator/health/readiness`.
6. Esperar a que MySQL, backend y frontend estén activos. Revisar los logs del backend para confirmar que Flyway aplica las migraciones y no hay errores. Si el backend no resuelve MySQL o falla la escritura de evidencias, corregir las referencias o el volumen antes de publicar la URL.
7. Verificar desde una terminal: `curl -i https://<dominio>/api/v1/system/info`, `curl -i https://<dominio>/healthz` (debe responder 200 con `"status":"UP"`, es la URL para el monitor de disponibilidad), `curl -i https://<dominio>/` y `SMOKE_BASE_URL=https://<dominio> SMOKE_EMAIL=<cuenta> SMOKE_PASSWORD=<contraseña> bash infra/smoke.sh`. Con `SMOKE_BASE_URL`, `smoke.sh` prueba la URL existente y no crea ni destruye contenedores locales. Usar la cuenta solicitante dedicada a las pruebas automáticas (`smoke@unmsm.edu.pe` en staging), que nadie usa a mano: si se omiten `SMOKE_EMAIL` y `SMOKE_PASSWORD`, la prueba inicia sesión como `estudiante@unmsm.edu.pe` y falla en cuanto alguien cambia su contraseña. En el navegador, iniciar sesión como `estudiante@unmsm.edu.pe`, crear una solicitud y subir una evidencia; recargar y comprobar que se conserva la sesión y el archivo.
8. Registrar URL, resultado de las comprobaciones, captura del navegador, logs y consumo medido en [evidencias de Fase III](fase-3/evidencias.md). El código llega a los servicios con el despliegue continuo descrito a continuación.

## Despliegue continuo desde GitHub Actions

Los servicios `backend` y `frontend` de Railway **no tienen el repositorio conectado** como fuente. El único camino para que llegue código nuevo es el job `deploy-staging` de `.github/workflows/ci.yml`:

1. Se ejecuta solo en un *push* a `dev` y solo si `backend`, `frontend` y `smoke and e2e` terminaron en verde.
2. Para cada servicio (primero `backend`, después `frontend`) ejecuta `railway up --ci --service <servicio>` desde la raíz del repositorio; Railway aplica el Root Directory del servicio (`/backend` o `/frontend`).
3. Espera a que el despliegue quede `SUCCESS` (healthcheck superado) y comprueba la URL pública: `/` para el frontend y `/api/v1/system/info` para el backend.
4. Cada job usa el environment `staging` de GitHub, así que el despliegue aparece en **Deployments** con el commit y su estado.
5. Con los dos servicios desplegados, el job `smoke (staging)` ejecuta `infra/smoke.sh` contra el dominio público con la cuenta dedicada (`SMOKE_EMAIL`, `SMOKE_PASSWORD`). Comprueba el login, las solicitudes, las notificaciones, la documentación de la API y `/healthz`. Si falla, el despliegue ya está hecho, pero el CI queda en rojo y avisa que staging no funciona.

Configuración necesaria, sin guardar secretos en Git:

| Dónde | Nombre | Valor |
|---|---|---|
| Environment `staging` → secreto | `RAILWAY_API_TOKEN` | token de workspace de Railway (la prueba gratuita no permite crear tokens de proyecto) |
| Environment `staging` → variables | `RAILWAY_PROJECT_ID`, `RAILWAY_ENVIRONMENT_ID` | identificadores del proyecto y del ambiente; no son secretos |
| Environment `staging` → variable | `APP_URL` | dominio público del frontend, con `https://` |
| Environment `staging` → secretos | `SMOKE_EMAIL`, `SMOKE_PASSWORD` | cuenta solicitante dedicada a las pruebas automáticas; la usan `smoke (staging)` y el workflow `Staging quality` |

El token de workspace da acceso a todos los proyectos de la cuenta: vive solo en el environment `staging` de GitHub y se revoca en Railway al apagar el ambiente. Con este token `railway link` no funciona, por eso cada comando recibe `--project` y `--environment`. Con un plan que permita tokens de proyecto, conviene usar uno de esos en `RAILWAY_TOKEN`, que solo da acceso a un ambiente. Para desplegar a mano se usa el mismo comando desde la raíz: `railway up --ci --project <id> --environment <id> --service backend` y luego `--service frontend`. Si se vuelve a conectar el repositorio en Railway, cada *push* generaría un segundo despliegue paralelo al del CI.

## Rollback

En Railway → servicio → **Deployments**, elegir el despliegue anterior y ejecutar **Rollback**. Después, revertir el cambio en la rama con `git revert`.

## Apagar al terminar

En Railway, eliminar el proyecto completo, incluidos servicios y volúmenes, **después de exportar las evidencias necesarias**. Esto destruye los datos. Si se desea conservar el proyecto, detener o eliminar los servicios y revisar que los volúmenes no sigan consumiendo crédito. Comprobar en **Workspace Settings → Usage** el consumo final.
