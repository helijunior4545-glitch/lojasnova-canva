#!/usr/bin/env bash
set -euo pipefail
# Explicitly scoped to a fresh dedicated staging database. Never use with production.
[[ "${CANVAS_CONFIRM_STAGING:-}" == "lojasnova-canva-staging" ]] || { echo "Explicit staging confirmation required"; exit 78; }
[[ $# -eq 1 && ( "$1" == init || "$1" == roles ) ]] || { echo "Usage: stage-backend.sh init|roles"; exit 64; }
cd "$(dirname "$0")/../.."
# Fix the project name; never inherit a different Compose project.
compose=(docker compose --project-name lojasnova-canva-staging -f deploy/studio/compose.backend.yaml)
sql() {
  "${compose[@]}" exec -T db sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -h 127.0.0.1 -w -U supabase_admin -d canvas -v ON_ERROR_STOP=1 "$@"' sh "$@"
}
# Verify database identity and administrator before any SQL mutation.
[[ "$(sql -Atqc "SELECT current_database() || ':' || current_user")" == "canvas:supabase_admin" ]] || { echo "Unexpected database identity"; exit 78; }
case "$1" in
  init)
    sql < apps/builder/backend/postgres/init.sql
    echo "Staging extensions initialized; apply reviewed migrations next."
    ;;
  roles)
    # Refuse provisioning before the migration ledger is complete.
    [[ "$(sql -Atqc 'SELECT CASE WHEN count(*) > 0 AND count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL) = 0 THEN 1 ELSE 0 END FROM public._prisma_migrations')" == 1 ]] || { echo "Incomplete migrations"; exit 78; }
    sql < deploy/studio/roles.sql
    echo "Base roles created. Set authenticator password securely and review explicit grants before starting PostgREST."
    ;;
esac
