// Probe from a separate container, without session or browser fetch metadata.
export async function probeExternalHealth(origin, fetcher = fetch) {
  try {
    const response = await fetcher(new URL("/healthz", origin), {
      redirect: "manual", signal: AbortSignal.timeout(4000),
    });
    const validHeaders = !response.headers.has("set-cookie") &&
      !response.headers.has("location") &&
      /(?:^|,\s*)no-store(?:,|$)/i.test(response.headers.get("cache-control") ?? "");
    const body = response.status === 200 && validHeaders ? await response.text() : null;
    if (body === null) await response.body?.cancel();
    return { ok: response.status === 200 && validHeaders && body === "ok\n", code: response.status };
  } catch {
    return { ok: false, code: "unreachable" };
  }
}
if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  const result = await probeExternalHealth(process.argv[2]);
  console.log("[smoke] external HTTP liveness:", JSON.stringify(result));
  process.exitCode = result.ok ? 0 : 1;
}
