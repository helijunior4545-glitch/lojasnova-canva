# V1.1-alpha: publisher service boundary

The upstream local shared deployment router returns NOT_IMPLEMENTED. Do not present a successful publish without an actual deployment backend. The default is disabled; remote tRPC is enabled only with explicit CANVAS_PUBLISH_MODE=studio, a trusted HTTPS CANVAS_PUBLISHER_ORIGIN, TRPC_SERVER_URL, strong TRPC_SERVER_API_TOKEN and independent PUBLISHER_HOST. The placeholder publication-disabled.invalid is not a live domain.

The existing shared service contract contains domain procedures as well as publish, unpublish and publish-log procedures. A Studio-owned service must implement those contracts, authenticate server calls, validate project/domain ownership, obtain build bundles from trusted builder origin, isolate generation workloads, atomically deploy artifacts and support rollback. This commit does not implement that backend, provision DNS, or enable publication. The runtime smoke gate is still in progress as of this commit.
