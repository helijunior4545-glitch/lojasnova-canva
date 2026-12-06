#!/usr/bin/env bash
set -euo pipefail
# Explicitly scoped to a fresh dedicated staging database. Never use with production.
[[ "${CANVAS_CONFIRM_STAGING:-}" == "lojasnova-canva-staging" ]] || { echo "Explicit staging confirmation required"; exit 78; }
[[ $# -eq 1 && "$1" =~ ^(init|roles|audit|grants|verify)$ ]] || { echo "Usage: stage-backend.sh init|roles|audit|grants|verify"; exit 64; }
cd "$(dirname "$0")/../.."
# Fix the project name; never inherit a different Compose project.
compose=(docker compose --project-name lojasnova-canva-staging -f deploy/studio/compose.backend.yaml)
sql() {
  "${compose[@]}" exec -T db sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -h 127.0.0.1 -w -U supabase_admin -d canvas -v ON_ERROR_STOP=1 "$@"' sh "$@"
}
[[ "$(sql -Atqc "SELECT current_database() || ':' || current_user")" == "canvas:supabase_admin" ]] || { echo "Unexpected database identity"; exit 78; }
require_migrations() {
  [[ "$(sql -Atqc 'SELECT CASE WHEN count(*) > 0 AND count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL) = 0 THEN 1 ELSE 0 END FROM public._prisma_migrations')" == 1 ]] || { echo "Incomplete migrations"; exit 78; }
}
require_stopped_rest() {
  local running
  running=$("${compose[@]}" ps --status running -q postgrest)
  [[ -z "$running" ]] || { echo "Stop staging PostgREST before provisioning"; exit 78; }
}
case "$1" in
  init)
    require_stopped_rest
    sql < apps/builder/backend/postgres/init.sql
    echo "Staging extensions initialized; apply reviewed migrations next."
    ;;
  roles)
    require_stopped_rest
    require_migrations
    sql < deploy/studio/roles.sql
    echo "Base roles created. Set authenticator password securely and review explicit grants before starting PostgREST."
    ;;
  audit)
    require_migrations
    sql < deploy/studio/editor-privilege-audit.sql
    ;;
  grants)
    [[ "${CANVAS_APPROVE_RESTRICTED_GRANTS:-}" == "private-staging-only" ]] || { echo "Review and explicitly approve restricted staging grants"; exit 78; }
    require_stopped_rest
    require_migrations
    sql < deploy/studio/editor-staging-grants.sql
    echo "Restricted grants applied. Run audit and verify before starting PostgREST."
    ;;
  verify)
    [[ "${CANVAS_CONFIRM_FRESH_DATABASE:-}" == "yes" ]] || { echo "Fixture verification requires a fresh staging database"; exit 78; }
    require_stopped_rest
    require_migrations
    [[ "$(sql -Atqc 'SELECT CASE WHEN EXISTS (SELECT 1 FROM public."User") OR EXISTS (SELECT 1 FROM public."Project") THEN 0 ELSE 1 END')" == 1 ]] || { echo "Fixture verification refused: database is not empty"; exit 78; }
    sql < deploy/studio/editor-staging-test.sql
    echo "Restricted grants and rollback fixture verified."
    ;;
esac
