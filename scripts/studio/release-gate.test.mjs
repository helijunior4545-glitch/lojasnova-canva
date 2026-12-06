import {test} from "node:test";
import assert from "node:assert/strict";
import {verifyRelease} from "./release-gate.mjs";
const sha = "a".repeat(40);
const repo = "helijunior4545-glitch/lojasnova-canva";
const run = (url, overrides = {}) => ({
  id: 123, head_sha: sha, head_branch:"main", event:"push", run_number:1, run_attempt:1,
  path:".github/workflows/"+url.pathname.split("/").at(-2), head_repository:{full_name:repo},
  status:"completed", conclusion:"success", ...overrides
});
const mock = (makeRuns) => async (url, options) => {
  assert.equal(url.searchParams.get("head_sha"),sha);
  assert.equal(url.searchParams.get("branch"),"main");
  assert.equal(options.redirect,"error");
  return Response.json({workflow_runs:makeRuns(url)});
};
test("requires two successful workflows for exact commit",async()=>{
  const result=await verifyRelease(sha,mock(url=>[run(url)]));
  assert.equal(result.eligibleForPrivateStaging,true);
  assert.equal(result.productionApproved,false);
  assert.equal(result.checks.length,2);
});
for (const [name,override] of [
  ["different sha",{head_sha:"b".repeat(40)}],["different branch",{head_branch:"other"}],
  ["different repository",{head_repository:{full_name:"fork/other"}}],["wrong workflow",{path:".github/workflows/other.yml"}],
  ["pull request",{event:"pull_request"}],["pending",{status:"in_progress",conclusion:null}],
  ["failure",{conclusion:"failure"}]
]) test("blocks "+name,async()=>assert.equal((await verifyRelease(sha,mock(url=>[run(url,override)]))).eligibleForPrivateStaging,false));
test("blocks a later failed run even after success",async()=>assert.equal((await verifyRelease(sha,mock(url=>[run(url),run(url,{run_number:2,conclusion:"failure"})]))).eligibleForPrivateStaging,false));
test("blocks missing or unavailable CI",async()=>{
  assert.equal((await verifyRelease(sha,mock(()=>[]))).eligibleForPrivateStaging,false);
  assert.equal((await verifyRelease(sha,async()=>new Response(null,{status:403}))).eligibleForPrivateStaging,false);
});
test("blocks one failed workflow",async()=>{
  const result=await verifyRelease(sha,mock(url=>[run(url,{conclusion:url.pathname.includes("core-build")?"failure":"success"})]));
  assert.equal(result.eligibleForPrivateStaging,false);
});
test("rejects branch names and short commits before network",async()=>assert.rejects(verifyRelease("main",async()=>{throw Error("unexpected");}),/full lowercase/));
