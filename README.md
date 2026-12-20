

## Mentor / tutor selection workflow

1. The student submits a mentorship or tutoring request from their authenticated account.
2. Operations reviews the request and sends one or more structured offers from the admin assignment area. Each offer stores the public mentor/tutor, description, optional price, terms, and optional expiry.
3. The student opens `/dashboard/requests`, compares the options, and explicitly selects one. The API locks the application, records the selected offer, closes the other offers, and changes the application status to `accepted`.
4. The assignment screen lists only accepted requests. The administrator must assign the exact person selected by the student; the backend rejects a different person or an offer that was not selected.
5. Capacity is rechecked under a per-provider PostgreSQL advisory lock, and assignment plus session records are committed together.

The in-app message thread remains available for questions and coordination, but it is no longer the source of truth for the student’s selection.

## PostgreSQL and media backups

The optional `backup` Compose profile creates a compressed snapshot immediately when started, then repeats it every `BACKUP_INTERVAL_SECONDS` (default: 24 hours). Each snapshot contains:

- Four independent PostgreSQL custom-format dumps (auth, application, people, and content databases). Role names/passwords are provisioned from the deployment `.env` and `infra/postgres/init-databases.sh`.
- The `chekad_media` volume archive.
- SHA-256 checksums for both files.

Snapshots are written under `./backups/<UTC timestamp>/`. The directory is excluded from Git and should be placed on a disk with restricted access. Database dumps contain sensitive account and application data; copy them to encrypted off-site storage for disaster recovery.

Start scheduled backups:

```sh
docker compose --profile backup up -d backup
```

Run a one-time backup (without leaving the scheduler running):

```sh
docker compose --profile backup run --rm --entrypoint /bin/sh backup /scripts/backup-once.sh
```

### Restore

1. Stop application writers while keeping PostgreSQL running:

```sh
docker compose --profile backup stop backup
docker compose stop gateway frontend auth-service application-service people-service content-service application-retention
```

2. Verify and restore a snapshot. Replace the timestamp with an existing directory name:

```sh
docker compose --profile backup run --rm --entrypoint /bin/sh backup /scripts/restore.sh /backups/<UTC-timestamp> --confirm
```

3. Start the application again:

```sh
docker compose up -d
```

Restore drops and recreates the four service databases using the migrator roles configured in `.env`, restores their contents, and reapplies runtime grants. It does not store role passwords: keep `.env` and its secrets in a separate encrypted secret store. The media volume is replaced. This is destructive: use `--confirm` only after checking the snapshot and ensuring a current backup exists. Do not run restore while application services are writing. The restore script verifies SHA-256 checksums before changing data.

### Recovery checks

At least monthly, restore the latest snapshot into an isolated test environment, run database migrations/health checks, and verify representative media files. A successful backup command alone is not proof of recoverability. Keep at least one encrypted copy outside the server; the local `./backups` directory does not protect against host or disk loss.


## Production Gateway (TLS)

The default Compose file intentionally remains HTTP-only for local development.
For production, provision a TLS certificate before starting the gateway. The
certificate directory mounted into the container must contain the actual
`fullchain.pem` and `privkey.pem` files (not broken symlinks).

For Chekad, the owner-designated primary production hostname is `chekadschool.ir` (apex host, without `www`). The production Nginx gateway accepts this hostname only, rejects unknown Host values, and redirects HTTP to the fixed HTTPS origin. The `www` alias is not enabled; add it only after its DNS record and matching TLS certificate are provisioned. Once the server, DNS, and TLS certificate are ready, set these values in the private production `.env` file. The production Compose override rejects an unset value, and the frontend rejects HTTP, localhost, IP literals, and reserved example domains:

```dotenv
APP_ENV=production
PUBLIC_SITE_ORIGIN=https://chekadschool.ir
AUTH_COOKIE_SECURE=true
GATEWAY_PORT=80
GATEWAY_HTTPS_PORT=443
TLS_CERT_DIR=/absolute/path/to/tls
```

Keep the existing production requirements for `JWT_SECRET`, `OTP_HASH_SECRET`,
and the HTTPS SMS gateway configuration. Do not commit the `.env` file or
private key material.

Validate and start with the production override:

```sh
docker compose -f docker-compose.yml -f docker-compose.production.yml config
docker compose -f docker-compose.yml -f docker-compose.production.yml up -d --build
```

The gateway redirects HTTP requests to HTTPS, negotiates TLS 1.2/1.3, sends HSTS
and the existing security headers, and overwrites forwarded client-IP headers
with the address observed at the edge gateway. This assumes the Nginx gateway
is the public edge; do not place an unconfigured proxy in front of it. Renew
certificates on the host and restart the gateway after renewal:

```sh
docker compose -f docker-compose.yml -f docker-compose.production.yml restart gateway
```

## Local-only production build

To run the optimized Next.js production build locally at `http://localhost:8080`
without configuring a public domain or TLS certificate, use the dedicated
loopback-only override (requires Docker Compose v2.24 or newer for the `!override` merge tag):

```sh
docker compose -f docker-compose.yml -f docker-compose.production-local.yml config
docker compose -f docker-compose.yml -f docker-compose.production-local.yml up -d --build
```

This profile sets `APP_ENV=production` and explicitly permits only
`http://localhost:8080` as the public origin. The gateway is bound to
`127.0.0.1`, so it is not reachable from other machines. Secure auth cookies
are disabled only for this local HTTP profile. Do not expose this profile to
the internet or use it as the public deployment configuration.

For an internet-facing deployment, continue using
`docker-compose.production.yml`, a real domain controlled by the site owner,
HTTPS, TLS certificates, and secure auth cookies. The local profile does not
satisfy public-domain, canonical URL, or search-indexing requirements.
