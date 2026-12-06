# LojasNova Studio deployment gates

Status: preparation only. No production deployment has been performed.

## Architecture

Use a separate Node.js 22 / pnpm 9.14.4 builder service, dedicated PostgreSQL database and internal PostgREST service. Keep the Studio control plane independent. Determine the actual upstream backend initialization commands from the pinned source before containerization. Asset storage, publisher, and preview origin require separate configuration and validation.

## Release blockers

- Resolve the optional proprietary `packages/sdk-components-animation` dependency before commercial build or hosting. Do not fetch the private submodule or assume the AGPL covers this package. Obtain authorization or use a clean AGPL-only upstream configuration/replacement following license review.
- Do not expose the development defaults in `apps/builder/.env`. Explicitly disable development login and supply unique authentication secrets, database credentials and correctly signed PostgREST credentials via the Studio secret manager. Never commit production credentials.
- Keep database and PostgREST internal. Validate authentication, authorization, RLS, migrations and tenant isolation before public exposure.
- Isolate user-generated previews from the authenticated builder on a separate origin; validate cookies, CSP and access controls.
- Validate asset storage, upload restrictions, persistence, backup and restoration, and publishing without upstream production credentials.
- Build the pinned source with its lockfile, run tests and smoke checks, verify health endpoints and non-root runtime before deploying.
- Preserve upstream notices, license and corresponding source access under AGPL.

## Acceptance sequence

1. Inventory the pinned source, dependencies and license boundaries.
2. Run an isolated build and backend bootstrap on staging; no production data.
3. Validate login, create/edit/save/reopen project, upload asset, preview and export.
4. Validate publish integration separately with a test domain.
5. Verify security and rollback, then approve controlled deployment.
