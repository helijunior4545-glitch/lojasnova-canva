import {test} from "node:test";
import assert from "node:assert/strict";
import {deriveIngress,verifyIngress} from "./ingress-plan.mjs";
import {parseBuilderUrl} from "../../packages/protocol/src/builder-api/url.ts";
const project="090e6e14-ae50-4b2e-bd22-71733cec05bb";
test("three-label dashboard uses dedicated nested wildcard",()=>{
  const plan=deriveIngress("https://canva.lojasnova.com.br".replace(".com.br",".com"));
  assert.equal(plan.wildcardDns,"*.canva.lojasnova.com");
  assert.equal(plan.probeProject,"https://p-"+project+".canva.lojasnova.com");
});
test("four-label dashboard uses sibling branch format as existing builderUrl does",()=>{
  const plan=deriveIngress("https://canva.lojasnova.com.br");
  assert.equal(plan.wildcardDns,"*.lojasnova.com.br");
  assert.equal(plan.probeProject,"https://p-"+project+"-dot-canva.lojasnova.com.br");
  assert.equal(plan.githubCallback,"https://canva.lojasnova.com.br/auth/github/callback");
});
for(const value of ["http://canvas.example.org","https://canvas.example.org/","https://canvas.example.org:8443","https://127.0.0.1","https://localhost","https://user@canvas.example.org","https://p-"+project+".example.org","https://bad_.example.org","https://"+ "a".repeat(40)+".lojasnova.com.br"]){
  test("reject unsupported deployment origin "+value,()=>assert.throws(()=>deriveIngress(value)));
}
for(const suffix of ["extra","-dot-","-dot-bad-","-dot--bad"]){
  test("reject malformed project label "+suffix,()=>assert.equal(parseBuilderUrl("https://p-"+project+suffix+".example.org").projectId,undefined));
}
test("HTTPS probes dashboard and wildcard route without credentials",async()=>{
  const plan=deriveIngress("https://canvas.example.org");
  const calls=[];
  const results=await verifyIngress(plan,async(url,options)=>{
    calls.push(url);assert.equal(options.redirect,"manual");assert.equal(options.headers,undefined);
    return new Response("ok\n",{headers:{"cache-control":"no-store"}});
  });
  assert.deepEqual(calls,[plan.dashboard+"/healthz",plan.probeProject+"/healthz"]);
  assert.ok(results.every(x=>x.ok));
});
test("reject a redirect or wrong proxy target",async()=>{
  const plan=deriveIngress("https://canvas.example.org");
  let calls=0;
  const results=await verifyIngress(plan,async()=>++calls===1?new Response(null,{status:302,headers:{location:"/login"}}):new Response("wrong",{headers:{"cache-control":"no-store"}}));
  assert.ok(results.every(x=>!x.ok));
});
