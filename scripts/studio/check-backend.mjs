// Only fixed diagnostic codes and numeric HTTP statuses; never emit credentials or response bodies.
export async function checkBackendStatus(env=process.env,fetcher=fetch) {
  if(!env.POSTGREST_URL||!env.POSTGREST_API_KEY)return {ok:false,code:"missing_configuration"};
  try {
    const url=new URL("/UserProduct?select=userId&limit=0",env.POSTGREST_URL);
    const response=await fetcher(url,{headers:{Authorization:"Bearer "+env.POSTGREST_API_KEY,apikey:env.POSTGREST_API_KEY},redirect:"error",signal:AbortSignal.timeout(5000)});
    await response.body?.cancel();
    return {ok:response.ok,code:response.status};
  }catch{return {ok:false,code:"unreachable"};}
}
export async function checkBackend(env=process.env,fetcher=fetch){return (await checkBackendStatus(env,fetcher)).ok;}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href){const result=await checkBackendStatus();console.log("[canvas] Backend readiness:",result.code);process.exitCode=result.ok?0:1;}
