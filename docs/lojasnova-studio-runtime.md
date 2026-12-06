# Canvas Studio runtime candidate (V0.4)

This is a staging candidate, not a validated release. Build is intentionally blocked until the proprietary animation package has been licensed for the intended usage or replaced with a reviewed open-source implementation. Do not initialize the private submodule. The public repository contains a separate EULA for the animation package.

## Studio settings (candidate)

- Build: Dockerfile at repository root; only after documented license clearance, pass CANVAS_ANIMATION_LICENSE_APPROVED=true as a build argument.
- Runtime: image default command; port 8000; health path / (HTTP liveness only); user 10001:10001.
- Dedicated PostgreSQL and internal PostgREST; do not publish either database service to the internet.
- Supply DATABASE_URL, DIRECT_URL, POSTGREST_URL, POSTGREST_API_KEY, AUTH_SECRET, AUTH_WS_CLIENT_ID, AUTH_WS_CLIENT_SECRET, DEPLOYMENT_URL and either GH_CLIENT_ID/GH_CLIENT_SECRET or GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET through the Studio secret manager. Do not use upstream development defaults.
- Set HOST=0.0.0.0, PORT=8000, NODE_ENV=production, DEPLOYMENT_ENVIRONMENT=production, DEV_LOGIN=false.
- Configure database roles, migrations and PostgREST grants before starting the application. Run sh scripts/studio/migrate.sh as a single controlled release job after backup, not in every replica.
- Configure separate preview origin, storage and publisher. Their exact upstream contracts still need verification; no existing Webstudio production services or credentials should be assumed available.
- Configuration tests: node --test scripts/studio/config.test.mjs.

## Acceptance

Build the image, check UID, validate migrations against an empty dedicated database, confirm OAuth and project CRUD, test preview isolation and uploads, verify export and publishing, test backups and rollback. Do not expose publicly until these pass. No successful build or deploy is asserted by this commit.
