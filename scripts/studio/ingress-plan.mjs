import { parseBuilderUrl } from "../../packages/protocol/src/builder-api/url.ts";
import { pathToFileURL } from "node:url";

const projectId = "090e6e14-ae50-4b2e-bd22-71733cec05bb";
export function deriveIngress(value) {
  if (typeof value !== "string") throw new Error("DEPLOYMENT_URL must be a canonical HTTPS DNS origin");
  let url;
  try { url = new URL(value); } catch { throw new Error("DEPLOYMENT_URL must be a canonical HTTPS DNS origin"); }
  const labels = url.hostname.split(".");
  if (url.protocol !== "https:" || value !== url.origin || url.port ||
      labels.length < 2 || labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ||
      !/[a-z]/.test(labels.at(-1)) || parseBuilderUrl(url.origin).projectId) {
    throw new Error("DEPLOYMENT_URL must be a canonical HTTPS DNS origin");
  }
  const projectLabels = [...labels];
  if (labels.length <= 3) projectLabels.unshift("p-" + projectId);
  else projectLabels[0] = "p-" + projectId + "-dot-" + labels[0];
  const projectHost = projectLabels.join(".");
  if (projectLabels[0].length > 63 || projectHost.length > 253) throw new Error("Project DNS name exceeds DNS limits");
  const projectOrigin = "https://" + projectHost;
  const parsed = parseBuilderUrl(projectOrigin);
  if (parsed.projectId !== projectId || parsed.sourceOrigin !== url.origin) throw new Error("Project origin cannot round-trip");
  return {
    dashboard: url.origin,
    wildcardDns: "*." + projectLabels.slice(1).join("."),
    probeProject: projectOrigin,
    healthPath: "/healthz",
    githubCallback: url.origin + "/auth/github/callback",
    googleCallback: url.origin + "/auth/google/callback",
  };
}

export async function verifyIngress(plan, fetcher = fetch) {
  const results = [];
  for (const [target, origin] of [["dashboard",plan.dashboard],["project",plan.probeProject]]) {
    try {
      const response = await fetcher(origin + plan.healthPath, {
        redirect: "manual", signal: AbortSignal.timeout(5000),
      });
      const safe = response.status === 200 && !response.headers.has("set-cookie") &&
        !response.headers.has("location") &&
        /(?:^|,\s*)no-store(?:,|$)/i.test(response.headers.get("cache-control") ?? "");
      const body = safe ? await response.text() : null;
      if (!safe) await response.body?.cancel();
      results.push({target, ok: safe && body === "ok\n", status: response.status});
    } catch { results.push({target, ok:false, status:"unreachable"}); }
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const plan = deriveIngress(process.env.DEPLOYMENT_URL);
    console.log(JSON.stringify(plan,null,2));
    if (process.argv.includes("--probe")) {
      const results = await verifyIngress(plan);
      console.log(JSON.stringify(results,null,2));
      if (!results.every(result => result.ok)) process.exitCode = 1;
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
