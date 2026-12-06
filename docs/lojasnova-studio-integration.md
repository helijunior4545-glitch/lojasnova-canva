# V0.9 — Studio integration candidate

Use deploy/studio/settings.example.json as a human-readable reference, not an API payload. The Studio source/API and server credentials have not been inspected, so compatibility with an automatic import format is not claimed.

## Setup order

1. Resolve the proprietary animation license gate and validate an image build.
2. Provision isolated PostgreSQL and PostgREST; apply controlled migrations and reviewed grants.
3. Configure external token rotation and OAuth; use only server-side secrets.
4. Select Dockerfile, main, port 8000, health path /healthz, UID/GID 10001, single replica, and persistent volume /data/canvas. Keep automatic migrations disabled.
5. Attach the internal backend network and configure HTTPS reverse proxy, preview isolation and wildcard project domains only after origin rules are validated.
6. Start privately. The entrypoint rejects incorrect UID/GID, invalid configuration, unavailable volume or backend. Docker health now checks the authenticated backend and local HTTP endpoint. The Studio external /healthz check is public liveness only (HTTP 200, fixed body, no session or database queries). It does not prove database readiness. Keep Docker health and the authenticated backend probe as separate gates. The disposable smoke now checks /healthz from a separate container without browser metadata and still requires the original root readiness check. Verify /healthz through the real Studio proxy before deployment.
7. Run acceptance tests before exposing the editor.

## Verification

Run node --test scripts/studio/*.test.mjs. On the target host verify image UID/GID, health status, restart persistence, OAuth and tenant boundaries. The readiness check uses a read-only table probe, not a complete database or editor test. No deployment or successful compilation is asserted.
