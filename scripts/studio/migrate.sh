#!/bin/sh
set -eu
: "${DATABASE_URL:?DATABASE_URL required}"
: "${DIRECT_URL:?DIRECT_URL required}"
# Run exactly once per release, with database backup and a dedicated migration role.
# Never reset a database from a deployment hook.
exec pnpm --filter=./packages/prisma-client migrations migrate
