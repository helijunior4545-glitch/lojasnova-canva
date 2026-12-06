FROM node:22-bookworm-slim AS build
ENV COREPACK_HOME=/opt/corepack PRISMA_BINARY_TARGET='["native"]'
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl python3 make g++ git && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@9.14.4 --activate
COPY . .
# Build only with an empty, independently authored compatibility workspace.
RUN CANVAS_ISOLATED_BUILD=true node scripts/studio/prepare-core-build.mjs /app
RUN pnpm install --frozen-lockfile
RUN pnpm --filter=@webstudio-is/prisma-client generate
# Resolve historical migration engines and clients during image build, not startup.
RUN set -eu; for schema in packages/prisma-client/prisma/migrations/*/schema.prisma; do [ -f "$schema" ] || continue; pnpm --filter=@webstudio-is/prisma-client exec prisma generate --schema="/app/$schema"; done
RUN CANVAS_STUDIO_BUILD=true pnpm --filter=@webstudio-is/builder build

FROM node:22-bookworm-slim AS runtime
ENV COREPACK_HOME=/opt/corepack COREPACK_ENABLE_NETWORK=0 PRISMA_BINARY_TARGET='["native"]'
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl && rm -rf /var/lib/apt/lists/* \
    && corepack enable \
    && groupadd -g 10001 canvas && useradd -u 10001 -g 10001 -m -s /usr/sbin/nologin canvas
COPY --from=build /opt/corepack /opt/corepack
RUN chmod -R a+rX /opt/corepack
WORKDIR /app
COPY --from=build --chown=10001:10001 /app /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8000 DEPLOYMENT_ENVIRONMENT=production DEV_LOGIN=false HOME=/home/canvas NODE_OPTIONS=--conditions=webstudio
RUN mkdir -p /data/canvas && chown 10001:10001 /data/canvas && chmod 700 /data/canvas
USER 10001:10001
RUN --network=none test "$(pnpm --version)" = 9.14.4
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 CMD ["node","scripts/studio/healthcheck.mjs"]
CMD ["node","scripts/studio/start.mjs"]
