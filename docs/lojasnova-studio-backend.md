# V0.6 — isolated backend staging candidate

The backend Compose file is a staging candidate based on the upstream pinned Supabase PostgreSQL image and PostgREST version. The project is named lojasnova-canva-staging and the isolated backend network defaults to lojasnova-canva-staging-backend. Set CANVAS_BACKEND_NETWORK to a unique name if needed. It exposes no host ports and creates a persistent database volume. It has not been run on the Studio.

## Provisioning sequence

1. Supply CANVAS_DB_PASSWORD, CANVAS_POSTGREST_DATABASE_URL and CANVAS_POSTGREST_JWT_SECRET through the secret manager. Do not commit them. Use a fresh database, not a shared production database.
2. Start only db with docker compose -f deploy/studio/compose.backend.yaml up -d db.
3. From the repository root, run CANVAS_CONFIRM_STAGING=lojasnova-canva-staging bash scripts/studio/stage-backend.sh init to apply the upstream extension initialization before migrations. Then run the upstream migration engine using dedicated migration credentials and scripts/studio/migrate.sh with the validated core-only image. Review migration results.
4. Run CANVAS_CONFIRM_STAGING=lojasnova-canva-staging bash scripts/studio/stage-backend.sh roles. The script verifies database identity and the migration ledger before applying deploy/studio/roles.sql as database administrator. Set a unique password for canvas_authenticator via a secure administrator session. Use this account in CANVAS_POSTGREST_DATABASE_URL; do not use postgres or supabase_admin.
5. With PostgREST stopped, audit the permissions using `CANVAS_CONFIRM_STAGING=lojasnova-canva-staging bash scripts/studio/stage-backend.sh audit`. Review the candidate grants and then apply them using `CANVAS_CONFIRM_STAGING=lojasnova-canva-staging CANVAS_APPROVE_RESTRICTED_GRANTS=private-staging-only bash scripts/studio/stage-backend.sh grants`. On a fresh, empty staging database only, run `CANVAS_CONFIRM_STAGING=lojasnova-canva-staging CANVAS_CONFIRM_FRESH_DATABASE=yes bash scripts/studio/stage-backend.sh verify`. This executes the transactional fixture and rolls it back; it refuses a database with users or projects. Re-run audit after grants. This is not a complete production authorization policy.
6. Start postgrest. Attach the builder to the backend network through the Studio. Keep ingress isolated from the database and PostgREST.
7. Generate a short-lived token with node scripts/studio/postgrest-token.mjs using the server-side signing secret. Inject only the resulting token as POSTGREST_API_KEY in the builder. Token rotation must be implemented before unattended operation. Do not send either credential to browsers.
8. Run node scripts/studio/check-backend.mjs in the builder environment. This checks a read-only upstream table endpoint, not write access, isolation or full database readiness.
9. Validate login and project CRUD on staging, backup and restore, tenant isolation and denied anonymous requests.

## Tests

node --test scripts/studio/config.test.mjs scripts/studio/postgrest-token.test.mjs

The rc6 core-only image and disposable stack passed CI run 47702966050. This does not authorize use of the excluded proprietary animation package or establish production readiness. The staging script and Compose changes require their own validation; no live Studio deployment is asserted.

## V1.1-rc10 — candidate editor permissions

Source inspection of user.server.ts, project.ts, build.ts, build-patch.ts, project authorization and dashboard queries identifies login/default workspace, project and build writes, plus read access to authorization, plan and dashboard relations. editor-staging-grants.sql is an intentionally restricted candidate for fresh private staging, not a production ACL or full feature policy. It removes PUBLIC schema usage and mutating RPC execution for the selected application routines; review any other dependent roles before applying. The disposable CI applies this profile and runs editor-staging-test.sql, which checks effective privileges and writes/reloads synthetic records in a transaction that rolls back. editor-privilege-audit.sql inventories effective relation permissions, RLS and routine execution (including security-definer functions). Review its output before any real staging application. A shared server JWT has no end-user row identity; application authorization remains essential. Database fixture tests are not OAuth, browser editor, cross-tenant, or complete RPC tests. Asset mutations, workspace sharing, cloning, publication and destructive operations remain outside this profile. No live database was changed.
