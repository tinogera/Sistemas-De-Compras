# Sistema de Solicitudes de Compra

Aplicación web para pedir compras dentro de una empresa: el solicitante carga lo que necesita, los aprobadores lo autorizan según reglas por monto, Compras cotiza, compra y emite las órdenes, y n8n avisa a cada uno por mail.

- Enunciado: [`Docs/enunciado.md`](Docs/enunciado.md)
- Diseño del sistema: [`Docs/diseno-del-sistema.md`](Docs/diseno-del-sistema.md)

**¿Solo querés verlo andando?** Andá directo a [Demo con un solo comando](#demo-con-un-solo-comando). Solo necesitás Docker.

## Probarlo online

**App:** https://sistema-compras-vert.vercel.app · **API (Swagger):** https://sistema-compras-api-7gwq.onrender.com/swagger-ui.html

Todos los usuarios usan la contraseña **`DemoCompras2026`**:

| Usuario | Rol |
|---|---|
| `solicitante@test.com` | Solicitante (Recursos Humanos) |
| `encargado@test.com` | Encargado de Compras |
| `encargado2@test.com` | Encargado de Compras |
| `supervisor@test.com` | Supervisor |
| `admin@test.com` | Administrador |
| `gg@test.com` | Solicitante (Gerencia General) |

- Está en un plan gratis: si nadie la usó en los últimos 15 minutos, el servidor se duerme y **la primera carga tarda alrededor de un minuto**. Si el login da error, esperá un momento y probá de nuevo.
- En la versión online no salen mails (no corre n8n) y los adjuntos se borran cuando el servidor se reinicia.

---

## Requisitos

| Herramienta | Versión | Para qué |
|---|---|---|
| Java (JDK) | **25** | Backend (Spring Boot 4.1). Maven viene incluido con `./mvnw` (3.9.16), no hace falta instalarlo |
| Node.js | **22** (22.12 o más nuevo) | Frontend (React 19 + Vite 8) |
| Docker Desktop | **4.x** con Docker Engine 29 o más nuevo | Postgres 17.6, n8n, Mailpit y los tests (Testcontainers) |
| Git | cualquiera reciente | |

Docker tiene que estar **abierto** para levantar el backend y para correr los tests.

## Configuración

Hay dos archivos de configuración. Ninguno se sube a git: cada uno tiene un `.env.example` de modelo.

```bash
cp back/.env.example back/.env
cp frontend/.env.example frontend/.env
```

### `back/.env`

| Variable | Qué es | Ejemplo |
|---|---|---|
| `POSTGRES_DB` | Nombre de la base | `sistema_compras` |
| `POSTGRES_USER` | Usuario de la base. **No** puede llamarse como un schema de la app (`auth`, `solicitudes`, `catalogo`, `compras`, `ordenes`, `reportes`, `auditoria`) | `sistema_compras` |
| `POSTGRES_PASSWORD` | Contraseña de la base | `una-clave-local` |
| `DB_PORT` | Puerto del host donde se publica Postgres | `5432` |
| `PORT_WEB_N8N` | Puerto de la web de Mailpit | `8025` |
| `SMTP` | Puerto SMTP de Mailpit | `1025` |
| `PORT_N8N` | Puerto de n8n | `5678` |
| `JWT_SECRET` | Clave para firmar los tokens de sesión. **Mínimo 48 caracteres** | una cadena larga al azar |
| `JWT_EXPIRACION_HORAS` | Duración de la sesión | `8` |
| `spring.profiles.active` | `dev` prende Swagger | `dev` |
| `DATOS_PRUEBA` | `true` crea sectores y usuarios de prueba si la base está vacía | `true` |
| `DATOS_PRUEBA_PASSWORD` | Contraseña de los usuarios de prueba. **Mínimo 8 caracteres** | `una-clave-de-prueba` |
| `ADJUNTOS_DIR` | Carpeta donde se guardan los adjuntos | `./adjuntos` |
| `N8N_WEBHOOK_URL` | Dónde el backend llama a n8n | `http://localhost:5678/webhook` |
| `N8N_API_KEY` | Clave que n8n manda en `X-API-Key` para pedir los recordatorios | una cadena al azar |
| `N8N_WEBHOOK_SECRET` | Opcional: firma de los webhooks hacia n8n | vacío |

Para generar un `JWT_SECRET`: `openssl rand -base64 48`.

### `frontend/.env`

| Variable | Qué es | Ejemplo |
|---|---|---|
| `BACKEND_URL` | Adónde manda Vite las llamadas a `/api` en desarrollo | `http://localhost:8080` |

## Levantar en desarrollo

Cada parte en su propia terminal:

```bash
# 1. Backend: levanta solo Postgres, Mailpit y n8n con back/compose.yaml
cd back
./mvnw spring-boot:run          # en Windows (cmd/PowerShell): mvnw.cmd spring-boot:run

# 2. Frontend
cd frontend
npm install
npm run dev
```

| Qué | URL |
|---|---|
| Aplicación | http://localhost:5173 |
| API | http://localhost:8080/api/v1 |
| Swagger (perfil `dev`) | http://localhost:8080/swagger-ui.html |
| n8n | http://localhost:5678 |
| Mailpit (mails de prueba) | http://localhost:8025 |

La primera vez el backend crea las tablas solo, con las migraciones de Flyway.

## Workflows de n8n

Los mails los manda n8n, y la primera vez hay que cargarle los workflows a mano. El paso a paso está en [`n8n/README.md`](n8n/README.md). En resumen:

1. Abrir n8n (http://localhost:5678) y crear el usuario dueño.
2. **Import from File** con cada JSON de [`n8n/workflows/`](n8n/workflows).
3. Crear dos credenciales y asignarlas en los nodos que las piden:
   - **SMTP**: host `mailpit`, puerto `1025`, sin usuario ni contraseña y con SSL/TLS apagado.
   - **Header Auth**: nombre `X-API-Key` y como valor el `N8N_API_KEY` del `.env`.
4. Activar los 4 workflows.

Los mails aparecen en Mailpit. Si n8n está caído, el backend guarda el aviso y lo reintenta: no se pierde nada.

## Usuarios de prueba

Con `DATOS_PRUEBA=true` y la base vacía, el backend crea estos usuarios. La contraseña de todos es la de `DATOS_PRUEBA_PASSWORD` (en la demo, `DEMO_PASSWORD`).

| Email | Rol |
|---|---|
| `solicitante@test.com` | Solicitante (Recursos Humanos) |
| `encargado@test.com` | Encargado de Compras |
| `supervisor@test.com` | Supervisor |
| `admin@test.com` | Administrador |
| `gg@test.com` | Solicitante (Gerencia General) |

Estos mails se pueden reemplazar por direcciones reales con `EMAIL_SOLICITANTE`, `EMAIL_ENCARGADO`, `EMAIL_SUPERVISOR`, `EMAIL_ADMIN` y `EMAIL_GG` en `back/.env` (para la demo, las mismas con el prefijo `DEMO_`). Así los avisos llegan a esas casillas: ver [n8n/README.md](n8n/README.md#mandar-los-mails-de-verdad-gmail).

## Tests

```bash
# Backend: necesita Docker abierto (Testcontainers levanta un Postgres propio)
cd back
JWT_SECRET=$(openssl rand -base64 48) ./mvnw verify

# Frontend
cd frontend
npm run lint
npm test
npm run build
```

Los tests del backend leen `back/.env` si existe. Si no lo tenés, pasá `JWT_SECRET` como en el ejemplo. El CI de GitHub (`.github/workflows/ci.yml`) corre lo mismo en cada PR.

## Demo con un solo comando

Levanta todo en Docker: Postgres, backend, frontend (servido con nginx), n8n y Mailpit. No necesita Java ni Node.

Antes de la primera vez, copiá `.env.demo.example` a `.env` (en la raíz del repo) y completá las claves. El `.env` no se sube al repo.

```bash
cp .env.demo.example .env   # y completarlo
docker compose -f compose.demo.yaml up --build
```

La primera vez tarda unos minutos porque compila el backend y el frontend. Cuando el backend dice `Started SolicitudeCompraApplication`, ya está listo:

| Qué | URL |
|---|---|
| Aplicación | http://localhost:5173 |
| Swagger | http://localhost:8080/swagger-ui.html |
| n8n | http://localhost:5678 |
| Mailpit | http://localhost:8025 |

- Se entra con los [usuarios de prueba](#usuarios-de-prueba) y la contraseña que pusiste en `DEMO_PASSWORD`.
- Para los mails hay que cargar los workflows en n8n ([ver arriba](#workflows-de-n8n)). La API key es la de `DEMO_N8N_API_KEY`.
- Si algún puerto está ocupado, cambialo en el mismo `.env` (`DEMO_PORT_APP`, `DEMO_PORT_N8N`, `DEMO_PORT_MAILPIT`).

Para apagarla: `docker compose -f compose.demo.yaml down`. Agregando `-v` también se borran los datos (base, adjuntos y n8n) y la próxima vez arranca de cero.

La demo y el entorno de desarrollo usan los mismos puertos (5173, 8080, 5678 y 8025): apagá uno antes de levantar el otro, o cambiá los puertos de la demo como se explica arriba.

## Problemas comunes

**`port is already allocated` o el puerto 5432 está ocupado.** Hay otro Postgres corriendo en tu máquina. Cambiá `DB_PORT` en `back/.env` (por ejemplo a `5433`) o apagá el otro.

**`Cannot connect to the Docker daemon` o los tests fallan con `Could not find a valid Docker environment`.** Docker Desktop está cerrado. Abrilo y esperá a que diga *Engine running*.

**Postgres no arranca después de cambiar de versión.** Postgres no puede abrir datos creados con otra versión mayor; pasa si tenías un volumen de `postgres:latest` (por ejemplo 18) y ahora el proyecto usa 17. En desarrollo se arregla borrando el volumen, lo que **borra los datos locales**: `cd back && docker compose down -v`.

**`Could not resolve placeholder 'JWT_SECRET'`.** Falta `back/.env`, o le falta esa variable. Si corrés los tests sin `.env`, pasala por la línea de comando (ver [Tests](#tests)).

**`DATOS_PRUEBA=true necesita DATOS_PRUEBA_PASSWORD de 8 caracteres o más`.** Completá `DATOS_PRUEBA_PASSWORD` en `back/.env`.

**`Schema validation: missing table [event_publication]` en una base nueva.** `POSTGRES_USER` se llama igual que un schema de la app (por ejemplo `compras`): Postgres crea las tablas en ese schema en vez de en `public`. Usá otro nombre de usuario y recreá la base con `docker compose down -v`.

**`./mvnw: /bin/sh^M: bad interpreter` (Linux o Mac).** Git dejó `mvnw` con fin de línea de Windows. Corré `sed -i 's/\r$//' back/mvnw`.

**No llegan los mails.** Fijate que los 4 workflows estén activos en n8n y que las credenciales SMTP y Header Auth estén asignadas. Los mails se ven en Mailpit, no en una casilla real.

## Desplegar gratis (Render + Neon + Vercel)

1. **Base de datos (Neon):** crear un proyecto en [neon.tech](https://neon.tech) y copiar los datos de conexión *directa* (no la *pooled*).
2. **Backend (Render):** en [render.com](https://render.com), *New → Blueprint* y elegir este repo. Lee `render.yaml` y pide estos valores:
   - `SPRING_DATASOURCE_URL`: `jdbc:postgresql://HOST/BASE?sslmode=require` con el host y la base de Neon.
   - `POSTGRES_USER` y `POSTGRES_PASSWORD`: los de Neon.
   - `JWT_SECRET`: generarlo con `openssl rand -base64 48`.
   - `DATOS_PRUEBA_PASSWORD`: la contraseña de los usuarios de prueba.
3. **Frontend (Vercel):** en [vercel.com](https://vercel.com), *Add New → Project*, elegir este repo y poner **Root Directory** en `frontend`. `frontend/vercel.json` manda `/api` al backend de Render. Si el servicio de Render quedó con otra URL, cambiarla ahí.
4. **Opcional:** para que el backend no se duerma, crear un monitor gratis en [UptimeRobot](https://uptimerobot.com) que pida `https://sistema-compras-api-7gwq.onrender.com/actuator/health` cada 10 minutos.

