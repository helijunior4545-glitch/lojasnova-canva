#!/usr/bin/env bash
set -euo pipefail
# Disposable runner only. Never point this script at existing services.
[[ "${CI:-}" == true && "${CANVAS_DISPOSABLE_SMOKE:-}" == true ]] || { echo "Disposable CI only"; exit 78; }
image="${1:-canvas-core:ci}"
suffix="$(openssl rand -hex 6)"
net="canvas-smoke-$suffix"
db="canvas-db-$suffix"
rest="canvas-rest-$suffix"
app="canvas-app-$suffix"
cleanup() { docker rm -f -v "$app" "$rest" "$db" >/dev/null 2>&1 || true; docker network rm "$net" >/dev/null 2>&1 || true; }
trap cleanup EXIT
password="$(openssl rand -hex 24)"
restpassword="$(openssl rand -hex 24)"
signing="$(openssl rand -hex 32)"
docker network create --internal "$net" >/dev/null
docker run -d --name "$db" --network "$net" --network-alias db -e POSTGRES_DB=canvas -e POSTGRES_PASSWORD="$password" ghcr.io/supabase/postgres:15.8.1.085@sha256:af083ef64d0408c8f098ee6f5c364a59b26f36fbc0f3a334a62c5c1d57362e9b >/dev/null
ready=false
for i in $(seq 1 60); do
  if docker exec -e PGPASSWORD="$password" "$db" psql -h 127.0.0.1 -w -U supabase_admin -d canvas -Atqc 'SELECT 1' >/dev/null 2>&1; then ready=true; break; fi
  sleep 2
done
[[ "$ready" == true ]] || { echo "Database did not become ready"; exit 1; }
echo "[smoke] Initializing SQL extensions"
docker exec -i -e PGPASSWORD="$password" "$db" psql -h 127.0.0.1 -w -U supabase_admin -d canvas -v ON_ERROR_STOP=1 < apps/builder/backend/postgres/init.sql
dburl="postgresql://supabase_admin:$password@db:5432/canvas"
echo "[smoke] Applying migrations"
docker run --rm --network "$net" -e DATABASE_URL="$dburl" -e DIRECT_URL="$dburl" --entrypoint sh "$image" scripts/studio/migrate.sh
echo "[smoke] Checking migration ledger"
docker exec -e PGPASSWORD="$password" "$db" psql -h 127.0.0.1 -w -U supabase_admin -d canvas -v ON_ERROR_STOP=1 -Atqc 'SELECT CASE WHEN count(*) > 0 AND count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL) = 0 THEN 1 ELSE 0 END FROM public._prisma_migrations' | grep -qx 1
docker exec -i -e PGPASSWORD="$password" "$db" psql -h 127.0.0.1 -w -U supabase_admin -d canvas -v ON_ERROR_STOP=1 < deploy/studio/roles.sql
# Staging-only candidate; never apply to a shared or production database.
docker exec -i -e PGPASSWORD="$password" "$db" psql -h 127.0.0.1 -w -U supabase_admin -d canvas -v ON_ERROR_STOP=1 -v pw="$restpassword" <<'SQL'
ALTER ROLE canvas_authenticator PASSWORD :'pw';
SQL
echo "[smoke] Verifying staging grants and transactional editor fixture"
docker exec -i -e PGPASSWORD="$password" "$db" psql -h 127.0.0.1 -w -U supabase_admin -d canvas -v ON_ERROR_STOP=1 < deploy/studio/editor-staging-grants.sql
docker exec -i -e PGPASSWORD="$password" "$db" psql -h 127.0.0.1 -w -U supabase_admin -d canvas -v ON_ERROR_STOP=1 < deploy/studio/editor-staging-test.sql
docker run -d --name "$rest" --network "$net" --network-alias postgrest -e PGRST_DB_URI="postgresql://canvas_authenticator:$restpassword@db:5432/canvas" -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=canvas_anonymous -e PGRST_JWT_SECRET="$signing" postgrest/postgrest:v12.2.12 >/dev/null
echo "[smoke] Starting application"
token="$(docker run --rm --entrypoint node -e CANVAS_POSTGREST_JWT_SECRET="$signing" "$image" scripts/studio/postgrest-token.mjs)"
docker run -d --name "$app" --network "$net" -e DATABASE_URL="$dburl" -e DIRECT_URL="$dburl" -e POSTGREST_URL=http://postgrest:3000 -e POSTGREST_API_KEY="$token" -e AUTH_SECRET="$(openssl rand -hex 32)" -e AUTH_WS_CLIENT_SECRET="$(openssl rand -hex 32)" -e AUTH_WS_CLIENT_ID=canvas-smoke -e GH_CLIENT_ID=synthetic-ci -e GH_CLIENT_SECRET=synthetic-ci -e DEPLOYMENT_URL=https://canvas.example.org -e CANVAS_STORAGE_MODE=local -e CANVAS_DATA_DIR=/data/canvas -e CANVAS_REPLICAS=1 "$image" >/dev/null
for i in $(seq 1 60); do
  if docker exec "$app" node scripts/studio/healthcheck.mjs --diagnostic; then
    # A valid service token must work; missing and invalid credentials must be explicitly rejected.
    docker exec "$app" node scripts/studio/smoke-auth.mjs
    # Probe the actual network listener from a separate disposable container.
    docker run --rm --network "$net" --entrypoint node "$image" scripts/studio/smoke-http.mjs "http://$app:8000"
    echo "Disposable stack readiness passed"
    exit 0
  fi
  if [[ "$(docker inspect -f '{{.State.Running}}' "$app")" != true ]]; then break; fi
  sleep 3
done
echo "Application readiness failed; container state:"
docker inspect -f 'running={{.State.Running}} exit={{.State.ExitCode}} oom={{.State.OOMKilled}}' "$app"
# No raw application logs; they may contain credentials.
exit 1
