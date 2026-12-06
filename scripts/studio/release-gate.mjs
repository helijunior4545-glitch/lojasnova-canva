import { pathToFileURL } from "node:url";
const repository = "helijunior4545-glitch/lojasnova-canva";
const workflows = ["canvas-studio-checks.yml", "canvas-core-build.yml"];

export async function verifyRelease(sha, fetcher = fetch) {
  if (typeof sha !== "string" || !/^[a-f0-9]{40}$/.test(sha)) {
    throw new Error("A full lowercase Git commit SHA is required");
  }
  const checks = [];
  for (const workflow of workflows) {
    try {
      const url = new URL("https://api.github.com/repos/" + repository + "/actions/workflows/" + workflow + "/runs");
      url.searchParams.set("head_sha", sha);
      url.searchParams.set("branch", "main");
      url.searchParams.set("per_page", "10");
      const response = await fetcher(url, {
        headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
        redirect: "error", signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) { await response.body?.cancel(); throw new Error("API unavailable"); }
      const data = await response.json();
      const runs = data.workflow_runs;
      if (!Array.isArray(runs)) throw new Error("Invalid response");
      const matching = runs.filter(run => run.head_sha === sha && run.head_branch === "main" &&
        run.path === ".github/workflows/" + workflow &&
        run.head_repository?.full_name === repository &&
        (run.event === "push" || run.event === "workflow_dispatch"));
      // Use the latest run, not a previous successful run superseded by failure.
      matching.sort((a,b) => b.run_number-a.run_number || b.run_attempt-a.run_attempt);
      const latest = matching[0];
      checks.push({ workflow, ok: latest?.status === "completed" && latest?.conclusion === "success",
        status: latest?.status ?? "missing", conclusion: latest?.conclusion ?? null, runId: latest?.id ?? null });
    } catch {
      checks.push({ workflow, ok: false, status: "unavailable", conclusion: null, runId: null });
    }
  }
  return { sha, eligibleForPrivateStaging: checks.every(check => check.ok), checks, productionApproved: false };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await verifyRelease(process.argv[2]);
    console.log(JSON.stringify(result, null, 2));
    if (!result.eligibleForPrivateStaging) process.exitCode = 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
