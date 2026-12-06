# V0.8 — persistent storage candidate

Two explicit modes use the existing upstream asset and staged upload interfaces.

## Local (first isolated deployment)

Set CANVAS_STORAGE_MODE=local, CANVAS_DATA_DIR=/data/canvas, CANVAS_REPLICAS=1, MAX_UPLOAD_SIZE=10. Attach a persistent volume at /data/canvas owned by UID/GID 10001. The entrypoint checks writable asset and upload directories. Never mount this directory as a public static root. Back up both database and assets consistently, then verify restore on staging. Local storage is single-replica only; the declared replica setting must match the actual Studio configuration.

## S3

Set CANVAS_STORAGE_MODE=s3 and all five upstream S3 variables (endpoint, region, access key, secret key, bucket). Use a dedicated private bucket and restricted credentials. HTTPS is mandatory. Leave S3_ACL unset for providers that reject ACLs, or set private. Verify both regular asset uploads and tus staged uploads with the chosen provider; compatibility is not assumed. No automatic storage migration is included.

## Acceptance gates

Run node --test scripts/studio/*.test.mjs. Validate actual uploads, file reads, image/font rendering, authenticated access, project isolation, backup/restore, restart persistence and staged upload cleanup. Audit the existing URL-import path for SSRF before enabling public access; this commit does not remediate it. License and build gates remain unresolved. No actual Studio deployment is claimed.
