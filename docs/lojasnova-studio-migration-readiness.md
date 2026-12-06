# V1.1-rc4 — migration preparation

Pre-generate historical Prisma migration clients at image build time, set native binary targets explicitly in both stages, and verify the migration ledger after applying migrations. The upstream migration CLI may regenerate historical clients; this change prepares cached engines and clients but does not remove that behavior. No database migration or actual runtime success is claimed until CI confirms it. The previous rc3 build was still running when this change was prepared.
