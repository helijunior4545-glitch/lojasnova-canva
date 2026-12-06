import { checkBackend } from "./check-backend.mjs";
import { inspectServiceToken } from "./token-policy.mjs";
export async function readiness(env = process.env, fetcher = fetch) {
  if (!inspectServiceToken(env.POSTGREST_API_KEY)) return false;
  if (!await checkBackend(env,fetcher)) return false;
  try {
    const response = await fetcher("http://127.0.0.1:" + (env.PORT || "8000") + "/", {
      redirect:"manual", signal:AbortSignal.timeout(4000),
    });
    await response.body?.cancel();
    return response.status >= 200 && response.status < 400;
  } catch { return false; }
}
