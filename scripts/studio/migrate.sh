#!/bin/sh
set -eu
: "${DATABASE_URL:?DATABASE_URL required}"
: "${DIRECT_URL:?DIRECT_URL required}"
# Run exactly once per release, with backup and dedicated migration credentials.
exec pnpm --filter=@webstudio-is/prisma-client migrations migrate --cwd ../../apps/builder
