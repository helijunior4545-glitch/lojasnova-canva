FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl python3 make g++ git && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@9.14.4 --activate
COPY . .
# The upstream animation package has its own proprietary EULA.
# Do not set this acknowledgment without documented authorization.
ARG CANVAS_ANIMATION_LICENSE_APPROVED=false
RUN test "$CANVAS_ANIMATION_LICENSE_APPROVED" = true || (echo 'Build blocked: resolve proprietary animation package rights first' >&2; exit 1)
RUN test ! -e packages/sdk-components-animation/private-src/README.md
RUN pnpm install --frozen-lockfile
RUN pnpm --filter=@webstudio-is/prisma-client generate
RUN CANVAS_STUDIO_BUILD=true pnpm --filter=@webstudio-is/builder build

FROM node:22-bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl && rm -rf /var/lib/apt/lists/* \
    && corepack enable && corepack prepare pnpm@9.14.4 --activate \
    && groupadd -g 10001 canvas && useradd -u 10001 -g 10001 -m -s /usr/sbin/nologin canvas
WORKDIR /app
COPY --from=build --chown=10001:10001 /app /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8000 DEPLOYMENT_ENVIRONMENT=production DEV_LOGIN=false HOME=/home/canvas NODE_OPTIONS=--conditions=webstudio
RUN mkdir -p /data/canvas && chown 10001:10001 /data/canvas && chmod 700 /data/canvas
USER 10001:10001
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 CMD ["node","scripts/studio/healthcheck.mjs"]
CMD ["node","scripts/studio/start.mjs"]
