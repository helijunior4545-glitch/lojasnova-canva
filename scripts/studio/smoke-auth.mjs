// Disposable smoke probe: do not print response bodies or credential-bearing URLs.
export async function probeDeniedAccess(env = process.env, fetcher = fetch) {
  if (!env.POSTGREST_URL) return { ok: false, stage: "configuration" };
  for (const [stage, headers] of [
    ["anonymous", {}],
    ["invalid_token", { Authorization: "Bearer invalid-smoke-token" }],
  ]) {
    try {
      const response = await fetcher(new URL("/UserProduct?select=userId&limit=0", env.POSTGREST_URL), {
        headers, redirect: "error", signal: AbortSignal.timeout(5000),
      });
      await response.body?.cancel();
      if (response.status !== 401 && response.status !== 403) {
        return { ok: false, stage, code: response.status };
      }
    } catch {
      return { ok: false, stage, code: "unreachable" };
    }
  }
  return { ok: true };
}
if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  const result = await probeDeniedAccess();
  console.log("[smoke] access denial:", JSON.stringify(result));
  process.exitCode = result.ok ? 0 : 1;
}
