# V0.7 — production authentication guardrails

Production disables development login in the application itself as well as the Studio entrypoint. Session and project OAuth secrets must be distinct and at least 32 characters. Configure GitHub or Google OAuth with the deployment origin and the application's registered callback route. Do not share credentials between environments.

The builder accepts only a short-lived HS256 service token with the canvas_api role and sufficient remaining lifetime. The startup inspection is structural and does not verify signatures; PostgREST must verify them. Keep the signing key outside the builder. Provision fresh tokens through an external secret manager and restart/roll out the builder before expiry. Automatic rotation is not yet implemented. Verify backend readiness after every rotation.

Test: node --test scripts/studio/*.test.mjs

Before release, verify OAuth round trip, secure cookies, logout, revoked/expired tokens, database permissions, tenant isolation and access through the real reverse proxy. This change does not establish that those integration tests pass. The proprietary package gate remains in place.
