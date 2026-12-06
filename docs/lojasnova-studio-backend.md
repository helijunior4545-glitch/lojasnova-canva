# V0.6 — isolated backend staging candidate

The backend Compose file is a staging candidate based on the upstream pinned Supabase PostgreSQL image and PostgREST version. It exposes no host ports and creates a persistent database volume. It has not been run on the Studio.

## Provisioning sequence

1. Supply CANVAS_DB_PASSWORD, CANVAS_POSTGREST_DATABASE_URL and CANVAS_POSTGREST_JWT_SECRET through the secret manager. Do not commit them. Use a fresh database, not a shared production database.
2. Start only db with docker compose -f deploy/studio/compose.backend.yaml up -d db.
3. Run the upstream migration engine using the dedicated migration credentials and scripts/studio/migrate.sh after the licensed builder image is available. Review migration results.
4. Apply deploy/studio/roles.sql as database administrator. Set a unique password for canvas_authenticator via a secure administrator session. Use this account in CANVAS_POSTGREST_DATABASE_URL; do not use postgres or supabase_admin.
5. Audit and explicitly grant the required table/function permissions to canvas_api. Audit PUBLIC grants, RLS and tenant boundaries; the SQL file is a starting point, not a complete authorization policy. Do not start public service before this work.
6. Start postgrest. Attach the builder to the backend network through the Studio. Keep ingress isolated from the database and PostgREST.
7. Generate a short-lived token with node scripts/studio/postgrest-token.mjs using the server-side signing secret. Inject only the resulting token as POSTGREST_API_KEY in the builder. Token rotation must be implemented before unattended operation. Do not send either credential to browsers.
8. Run node scripts/studio/check-backend.mjs in the builder environment. This checks a read-only upstream table endpoint, not write access, isolation or full database readiness.
9. Validate login and project CRUD on staging, backup and restore, tenant isolation and denied anonymous requests.

## Tests

node --test scripts/studio/config.test.mjs scripts/studio/postgrest-token.test.mjs

The animation license gate remains unresolved. No commercial release or successful image build is asserted.
