// Readiness probe: never writes data and never logs URLs or credentials.
export async function checkBackend(env = process.env, fetcher = fetch) {
  if (!env.POSTGREST_URL || !env.POSTGREST_API_KEY) return false;
  try {
    const url = new URL("/UserProduct?select=userId&limit=0", env.POSTGREST_URL);
    const response = await fetcher(url, {
      headers: { Authorization: "Bearer " + env.POSTGREST_API_KEY, apikey: env.POSTGREST_API_KEY },
      redirect: "error", signal: AbortSignal.timeout(5000),
    });
    await response.body?.cancel();
    return response.ok;
  } catch { return false; }
}
if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  if (!await checkBackend()) { console.error("[canvas] Backend readiness failed"); process.exitCode = 1; }
  else console.log("[canvas] Backend readiness passed");
}
