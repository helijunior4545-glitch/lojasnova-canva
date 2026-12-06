import {test} from "node:test";
import assert from "node:assert/strict";
import {issueToken} from "./postgrest-token.mjs";
import {readinessStatus} from "./readiness.mjs";
const env={POSTGREST_URL:"http://postgrest:3000",POSTGREST_API_KEY:issueToken("synthetic-signing-key-for-diagnostic-testing")};
test("identifies backend status",async()=>assert.deepEqual(await readinessStatus(env,async()=>new Response(null,{status:403})),{ok:false,stage:"backend",code:403}));
test("identifies application status",async()=>{let calls=0;assert.deepEqual(await readinessStatus(env,async()=>new Response(null,{status:++calls===1?200:500})),{ok:false,stage:"http",code:500});});
test("redacts thrown errors",async()=>assert.deepEqual(await readinessStatus(env,async()=>{throw Error("secret");}),{ok:false,stage:"backend",code:"unreachable"}));

test("local HTTP probe supplies same-origin fetch metadata without credentials",async()=>{let calls=0;const result=await readinessStatus(env,async(url,options)=>{if(++calls===2){assert.equal(options.headers["sec-fetch-site"],"same-origin");assert.equal(options.headers["sec-fetch-dest"],"document");assert.equal(options.headers.Authorization,undefined);assert.equal(options.redirect,"manual");}return new Response(null,{status:200});});assert.equal(result.ok,true);assert.equal(calls,2);});
