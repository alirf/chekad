# Local development

The project supports running the production frontend and a separate hot-reloading
development frontend at the same time.

## URLs

- Production frontend: http://localhost:8080
- Development frontend: http://127.0.0.1:3001

The development gateway reuses the production Nginx routes and rate limits, but
routes page requests to `frontend-dev`. API requests still reach the existing
local auth, application, people, and content services.

## Start the development frontend

Start the regular stack first if it is not already running:

```powershell
docker compose up -d
```

Then start only the development frontend and its gateway:

```powershell
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build frontend-dev gateway-dev
```

Open http://127.0.0.1:3001. Source files under `frontend/` are bind-mounted
into the container, so Next.js refreshes the development site as files change.
The production site remains available at http://localhost:8080.

## Logs and stopping development

```powershell
docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f frontend-dev
docker compose -f docker-compose.yml -f docker-compose.dev.yml stop frontend-dev gateway-dev
```

Stopping the development services does not stop the production stack or delete
the dependency/cache volumes.

## Dependency and build caching

- The development Dockerfile keeps the Node base image and `npm ci` layer
  aligned with the production Dockerfile, allowing BuildKit to reuse cached
  layers when possible.
- `frontend_dev_node_modules` persists installed dependencies across
  container recreation. They are installed into this volume at first startup.
- `frontend_dev_npm_cache` persists npm's download cache.
- `frontend_dev_next` persists Next.js' development build cache.
- The development entrypoint compares a hash of `package-lock.json` with the
  hash stored beside the installed dependencies. It runs `npm install` only
  when the lockfile changes, using the persistent npm cache and preserving
  already-installed packages where possible.
- Vazirmatn is self-hosted through `@fontsource-variable/vazirmatn`; neither
  Next.js compilation nor the browser needs to fetch the font from Google.

For ordinary TSX, CSS, or other source edits, do not rebuild the image. Hot
reload handles those changes automatically. If package manifests, the lockfile,
or the Dockerfile change, run the development `up --build` command again.

Avoid `docker compose down -v`: the `-v` flag removes named volumes and
therefore deletes the persistent database and development caches.

## Backend and data

The development frontend intentionally shares the existing local backend
services and PostgreSQL database with the production frontend. This keeps the
local setup lightweight, but actions performed in either frontend can affect
the same development data. The development gateway is bound to loopback
(`127.0.0.1`) and rewrites API Origin headers to the configured
`PUBLIC_SITE_ORIGIN` so backend same-origin checks continue to work.
