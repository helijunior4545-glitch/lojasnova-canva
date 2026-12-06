# V0.9 — Studio integration candidate

Use deploy/studio/settings.example.json as a human-readable reference, not an API payload. The Studio source/API and server credentials have not been inspected, so compatibility with an automatic import format is not claimed.

## Setup order

1. Select the independently built core-only image excluding proprietary animation, and verify its exact source revision with the private staging release gate. Do not enable excluded features.
2. Provision isolated PostgreSQL and PostgREST; apply controlled migrations and reviewed grants.
3. Configure external token rotation and OAuth; use only server-side secrets.
4. Select Dockerfile, main, port 8000, health path /healthz, UID/GID 10001, single replica, and persistent volume /data/canvas. Keep automatic migrations disabled.
5. Attach the internal backend network and configure HTTPS reverse proxy, preview isolation and wildcard project domains only after origin rules are validated.
6. Start privately. The entrypoint rejects incorrect UID/GID, invalid configuration, unavailable volume or backend. Docker health now checks the authenticated backend and local HTTP endpoint. The Studio external /healthz check is public liveness only (HTTP 200, fixed body, no session or database queries). It does not prove database readiness. Keep Docker health and the authenticated backend probe as separate gates. The disposable smoke now checks /healthz from a separate container without browser metadata and still requires the original root readiness check. Verify /healthz through the real Studio proxy before deployment.
7. Run acceptance tests before exposing the editor.

## Verification

Run node --experimental-strip-types --test scripts/studio/*.test.mjs. On the target host verify image UID/GID, health status, restart persistence, OAuth and tenant boundaries. The readiness check uses a read-only table probe, not a complete database or editor test. The rc13 and rc14 full CI runs succeeded (47705373834 and 47705991567). No live deployment is asserted.

## V1.1-rc15 — private deployment release gate

Use a full immutable commit SHA, not a moving main branch. Run `node scripts/studio/release-gate.mjs <full-commit-sha>` with Node 22. The read-only GitHub API check requires the latest matching run of both Canvas Studio checks and Canvas core build to succeed for that exact commit on main. Missing, failed, in-progress or inaccessible CI blocks the gate. No token is printed or required for this public-repository check; a rate limit also blocks the gate. It is a preflight check, not deployment automation or a signed attestation. CI labels the image with the source SHA and verifies the label. In Studio select the validated revision where supported; otherwise verify the checkout SHA before building and record the resulting image digest. Do not substitute an unvalidated revision. The example settings remain a human-readable reference.

Private deployment sequence: provision the dedicated staging backend, initialize extensions, back up before reviewed migrations, apply base roles and reviewed editor grants, set the authenticator password and service JWT through the secret manager, attach the backend network, and configure the ingress plan and OAuth callbacks. Keep publishing disabled and restrict ingress to approved testers. Verify /healthz, Docker readiness, sign-in, create/edit/reload, logout, cross-user denial, and restart persistence. The current staging grant profile excludes some features, including asset writes and sharing. Service token rotation is still required for unattended operation. No production release is authorized by this gate. If a failure occurs, stop ingress; do not automatically roll back database migrations or delete volumes. Reuse the previous validated image only after schema compatibility has been reviewed.

## V1.1-rc16 — installation handoff

Use the guarded backend commands in lojasnova-studio-backend.md. They require explicit staging confirmation, validate the database identity and migration ledger, refuse provisioning while PostgREST is running, and refuse fixture verification on a nonempty database. Their shell behavior is covered by mocked-Docker tests; real database grants and fixture SQL were exercised by rc13/rc14 disposable CI. Select an exact passing revision and check the Studio's actual routing, credentials, volumes and network before starting the editor. The private installation remains an operator action on the target server. No server or DNS changes are made by this commit.

## V1.1-rc17 — Studio image delivery

The existing LojasNova Studio pilot and static-page repository use ARM64 images in GHCR and publish the commit status context lojasnova/studio-web with an immutable image digest in target_url. The Canvas core workflow now preserves the existing AMD64 validation, then builds and verifies a native ARM64 image in a separate job, including the disposable PostgreSQL/PostgREST/application smoke. Only that tested local image is tagged and pushed (no rebuild). The registry is ghcr.io/helijunior4545-glitch/lojasnova-canva-studio-web; use the full manifest digest from the commit status rather than a floating tag. The publication job requires packages/statuses write permission; the existing validation job remains read-only. A successful publication is not permission to expose the app. Both workflows must pass before private staging. Runner availability, ARM64 support of pinned dependencies, package permissions, registry visibility and Studio image consumption must be verified in real execution. No image digest is claimed until publication succeeds. The current Studio server was not accessed.
