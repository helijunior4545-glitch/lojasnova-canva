import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,chmodSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";

const mock = "#!/usr/bin/env bash\nset -euo pipefail\necho \"$*\" >> \"$MOCK_LOG\"\ncase \"$*\" in\n  *\" ps --status running -q postgrest\"*) printf '%s' \"${MOCK_RUNNING:-}\";;\n  *\"current_database()\"*) printf '%s' \"${MOCK_IDENTITY:-canvas:supabase_admin}\";;\n  *\"_prisma_migrations\"*) printf '%s' \"${MOCK_MIGRATIONS:-1}\";;\n  *\"SELECT CASE WHEN EXISTS\"*) printf '%s' \"${MOCK_EMPTY:-1}\";;\n  *) cat >> \"$MOCK_LOG\";;\nesac\n";
function execute(args, overrides={}) {
  const dir=mkdtempSync(join(tmpdir(),"canvas-stage-"));
  try {
    const docker=join(dir,"docker");
    const log=join(dir,"log");
    writeFileSync(docker,mock);
    chmodSync(docker,0o700);
    writeFileSync(log,"");
    const result=spawnSync("bash",["scripts/studio/stage-backend.sh",...args],{
      encoding:"utf8", timeout:5000,
      env:{...process.env,PATH:dir+":"+process.env.PATH,MOCK_LOG:log,
        CANVAS_CONFIRM_STAGING:"lojasnova-canva-staging",
        CANVAS_APPROVE_RESTRICTED_GRANTS:"private-staging-only",
        CANVAS_CONFIRM_FRESH_DATABASE:"yes",...overrides},
    });
    return {status:result.status,log:readFileSync(log,"utf8"),output:result.stdout+result.stderr};
  } finally {rmSync(dir,{recursive:true,force:true});}
}
test("refuses missing staging confirmation without contacting Docker",()=>{
  const r=execute(["init"],{CANVAS_CONFIRM_STAGING:""});
  assert.equal(r.status,78);assert.equal(r.log,"");
});
test("refuses unrecognized operation",()=>{
  const r=execute(["delete"]);assert.equal(r.status,64);assert.equal(r.log,"");
});
test("refuses unexpected database identity",()=>{
  const r=execute(["roles"],{MOCK_IDENTITY:"other:postgres"});
  assert.equal(r.status,78);assert.ok(!r.log.includes("CREATE ROLE"));
});
test("refuses grants without explicit approval",()=>{
  const r=execute(["grants"],{CANVAS_APPROVE_RESTRICTED_GRANTS:""});
  assert.equal(r.status,78);assert.ok(!r.log.includes("REVOKE USAGE"));
});
test("refuses provisioning while PostgREST is running",()=>{
  const r=execute(["grants"],{MOCK_RUNNING:"container-id"});
  assert.equal(r.status,78);assert.ok(!r.log.includes("REVOKE USAGE"));
});
test("refuses incomplete migrations",()=>{
  const r=execute(["grants"],{MOCK_MIGRATIONS:"0"});
  assert.equal(r.status,78);assert.ok(!r.log.includes("REVOKE USAGE"));
});
test("applies only the reviewed grants with explicit confirmation",()=>{
  const r=execute(["grants"]);assert.equal(r.status,0);assert.ok(r.log.includes("REVOKE USAGE"));
});
test("refuses fixture verification on nonempty database",()=>{
  const r=execute(["verify"],{MOCK_EMPTY:"0"});assert.equal(r.status,78);assert.ok(!r.log.includes("studio-smoke-user"));
});
test("refuses fixture verification without fresh database confirmation",()=>{
  const r=execute(["verify"],{CANVAS_CONFIRM_FRESH_DATABASE:""});assert.equal(r.status,78);assert.ok(!r.log.includes("studio-smoke-user"));
});
test("executes rollback fixture only after fresh database check",()=>{
  const r=execute(["verify"]);assert.equal(r.status,0);assert.ok(r.log.includes("studio-smoke-user"));assert.ok(r.log.includes("ROLLBACK;"));
});
test("audit does not require stopping PostgREST or apply grants",()=>{
  const r=execute(["audit"],{MOCK_RUNNING:"running"});assert.equal(r.status,0);assert.ok(r.log.includes("rls_enabled"));assert.ok(!r.log.includes("REVOKE USAGE"));
});
