# app-capa

Sistema con **login** y **registro de clientes**, separado en 3 contenedores y
orquestado con **docker-compose**.

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   frontend   │ ──► │   backend    │ ──► │   database   │
│ nginx + HTML │     │  API Node    │     │ postgres:16  │
│  :8080       │     │  :3001 (api) │     │  :5438       │
└──────────────┘     └──────────────┘     └──────────────┘
        proxy /api ──────┘
```

- **frontend** (`frontend/`): nginx sirve el HTML/CSS/JS y hace de proxy de
  `/api/*` hacia el backend (por eso el navegador no sufre CORS).
- **backend** (`backend/`): API REST en Express (login con JWT + CRUD de clientes).
- **database**: PostgreSQL 16 con un volumen persistente (`db-data`).
- **db-init**: contenedor de un solo uso que crea las tablas y el usuario admin
  (reutiliza `backend/src/scripts/initDb.js`) y termina.

## Requisitos
- Docker + Docker Compose.

## Arrancar todo
```bash
docker compose up --build
```
Esto construye las imágenes, levanta la BD, ejecuta `db-init` (crea tablas +
admin) y arranca backend y frontend.

Abre la app en **http://localhost:8080** e inicia sesión con:
- **Email:** admin@appcapa.com
- **Password:** Admin123!

*(Las credenciales y secretos se configuran en el archivo `.env`.)*

## Comandos útiles
```bash
docker compose up --build -d     # levantar en segundo plano
docker compose ps                # estado de los contenedores
docker compose logs -f backend   # ver logs de un servicio
docker compose down              # parar y borrar contenedores (conserva datos)
docker compose down -v           # además borra el volumen de la BD (empezar limpio)
docker compose up --build backend  # reconstruir solo un servicio tras cambiar código
```

## Puertos (host)
| Servicio | URL / puerto | Para qué |
|---|---|---|
| frontend | http://localhost:8080 | La app (lo que usas) |
| backend  | http://localhost:3001 | API directa (pruebas: `/healthz`, `/api/...`) |
| database | localhost:5438 | Conectarte a Postgres con un cliente (opcional) |

## Configuración
Todo se define en [`.env`](.env): nombre/usuario/clave de la BD, `JWT_SECRET`,
y el usuario admin inicial. No se sube a git (está en `.gitignore`).

---

> El despliegue en **Kubernetes (minikube / EKS)** se hará como ejercicio aparte
> más adelante.
# eks-ejemplo
