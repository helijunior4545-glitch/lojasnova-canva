import { checkBackendStatus } from "./check-backend.mjs";
import { inspectServiceToken } from "./token-policy.mjs";
export async function readinessStatus(env=process.env,fetcher=fetch) {
  if(!inspectServiceToken(env.POSTGREST_API_KEY)) return {ok:false,stage:"token",code:"invalid"};
  const backend=await checkBackendStatus(env,fetcher);
  if(!backend.ok)return {ok:false,stage:"backend",code:backend.code};
  try {
    const response=await fetcher("http://127.0.0.1:"+(env.PORT||"8000")+"/",{redirect:"manual",headers:{"sec-fetch-site":"same-origin","sec-fetch-dest":"document"},signal:AbortSignal.timeout(4000)});
    await response.body?.cancel();
    return {ok:response.status>=200&&response.status<400,stage:"http",code:response.status};
  }catch{return {ok:false,stage:"http",code:"unreachable"};}
}
export async function readiness(env=process.env,fetcher=fetch){return (await readinessStatus(env,fetcher)).ok;}
