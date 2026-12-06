# V1.0-rc1 — Studio-owned execution

The upstream GitHub Actions workflows were removed from the active workflow directory. Their original definitions remain in Git history at 6e99d5adfa91f03d1291ce5b80c4e13dfe6b9b5a. Only Canvas Studio checks and Canvas core build remain active. GitHub Actions validates source and builds an ephemeral test image; it does not publish to a registry, deploy websites, or migrate a live database. Studio owns the actual build and deployment, including persistent services.

The core-only Docker build passed at 6e99d5adfa91f03d1291ce5b80c4e13dfe6b9b5a (Actions run 47698556816). The separate repository license review remains necessary. No claim of a functional deployed editor is made yet.

The runtime rejects inherited Vercel environment variables and known upstream service URLs when explicitly supplied. This is a configuration guard, not a complete audit of all embedded upstream endpoints. Preview isolation, publisher routing, database grants, token rotation, OAuth and actual startup must still be verified. Do not configure automatic production migrations. Existing historical runs may continue independently of this commit.

The next gate is a disposable full-stack smoke test, followed by deployment on a private Studio environment.
