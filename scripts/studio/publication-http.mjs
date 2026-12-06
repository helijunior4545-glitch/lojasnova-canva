// Internal static-site handler. Use only on a separate, cookieless site origin.
const types = new Map(Object.entries({html:"text/html; charset=utf-8",css:"text/css; charset=utf-8",js:"text/javascript; charset=utf-8",json:"application/json",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif",svg:"image/svg+xml",woff:"font/woff",woff2:"font/woff2",ico:"image/x-icon",txt:"text/plain; charset=utf-8"}));
const headers = {"X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Cache-Control":"no-cache"};
const reply = (status,body=null,extra={}) => new Response(body,{status,headers:{...headers,...extra}});
export function createPublicationHandler({store,resolveProject}) {
  if (!store || typeof resolveProject !== "function") throw Error("Trusted domain resolver required");
  return async request => {
    if (!["GET","HEAD"].includes(request.method)) return reply(405,null,{Allow:"GET, HEAD"});
    let url,path;
    try {
      url=new URL(request.url);
      if (!["http:","https:"].includes(url.protocol) || url.username || url.password) return reply(400);
      path=decodeURIComponent(url.pathname).slice(1);
      if (!path || path.endsWith("/")) path+="index.html";
      if (path.length>512 || !path.split("/").every(p=>/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(p))) return reply(404);
    } catch {return reply(400);}
    try {
      // Resolver must map only independently verified, explicitly bound hosts.
      // Never derive project identifiers from arbitrary subdomains or forwarded headers.
      const project=await resolveProject(url.hostname);
      if(!project)return reply(404);
      const version=await store.active(project);
      if(!version)return reply(404);
      const ext=path.split(".").pop().toLowerCase();
      const type=types.get(ext);
      if(!type)return reply(404);
      const bytes=await store.read(project,version,path);
      return reply(200,request.method==="HEAD"?null:bytes,{ "Content-Type":type,"Content-Length":String(bytes.byteLength)});
    } catch {return reply(404);}
  };
}
