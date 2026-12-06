import { mkdir, readFile, writeFile, rename, rm, realpath, lstat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createHash, randomUUID } from "node:crypto";

const identifier = value => {
  if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(value)) throw Error("Invalid publication identifier");
  return value;
};
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const versionId = value => {
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/.test(value)) throw Error("Invalid publication digest");
  return value;
};
const safeFile = value => {
  if (typeof value !== "string" || value.length > 512 || !value.split("/").every(part=>/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(part) && part !== "." && part !== "..")) throw Error("Invalid artifact path");
  return value;
};
// Only trusted internal workers may access this store. No network or HTTP routing here.
export async function createPublicationStore(directory) {
  const root = resolve(directory);
  await mkdir(root,{recursive:true,mode:0o700});
  if (await realpath(root) !== root) throw Error("Publication root must not contain symlinks");
  const projectRoot = async project => {
    const dir = join(root,identifier(project));
    await mkdir(dir,{mode:0o700}).catch(e=>{if(e.code!=="EEXIST")throw e});
    if (await realpath(dir) !== dir) throw Error("Invalid project storage");
    return dir;
  };
  const readManifest = async (dir,version) => {
    const target = join(dir,versionId(version));
    if (await realpath(target)!==target) throw Error("Invalid version storage");
    const data = await readFile(join(target,"manifest.json"));
    if(digest(data)!==version) throw Error("Manifest integrity failure");
    return JSON.parse(data);
  };
  return {
    async stage(project, artifacts) {
      if (!(artifacts instanceof Map) || artifacts.size<1 || artifacts.size>5000 || !artifacts.has("index.html")) throw Error("Invalid artifact collection");
      let size=0;
      const manifest=[];
      for(const [name,bytes] of artifacts) {
        safeFile(name);
        if(!(bytes instanceof Uint8Array)) throw Error("Artifact must contain bytes");
        size+=bytes.byteLength;
        if(size>100*1024*1024) throw Error("Artifact size limit exceeded");
        manifest.push({name,bytes:bytes.byteLength,sha256:digest(bytes)});
      }
      manifest.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
      const encoded=Buffer.from(JSON.stringify(manifest));
      const version=digest(encoded);
      const dir=await projectRoot(project);
      const temp=join(dir,".stage-"+randomUUID());
      await mkdir(temp,{mode:0o700});
      try {
        await mkdir(join(temp,"files"),{mode:0o700});
        for(const item of manifest) {
          const target=join(temp,"files",item.name);
          await mkdir(join(target,".."),{recursive:true,mode:0o700});
          const bytes=artifacts.get(item.name);
          if(digest(bytes)!==item.sha256) throw Error("Artifact changed during staging");
          await writeFile(target,bytes,{flag:"wx",mode:0o600});
        }
        await writeFile(join(temp,"manifest.json"),encoded,{flag:"wx",mode:0o600});
        try { await rename(temp,join(dir,version)); }
        catch(e) { if(!["EEXIST","ENOTEMPTY"].includes(e.code)) throw e; await readManifest(dir,version); }
        return version;
      } finally { await rm(temp,{recursive:true,force:true}); }
    },
    async activate(project,version) {
      const dir=await projectRoot(project);
      await readManifest(dir,version);
      const temp=join(dir,".active-"+randomUUID());
      try { await writeFile(temp,version,{flag:"wx",mode:0o600}); await rename(temp,join(dir,"active")); }
      finally { await rm(temp,{force:true}); }
      return version;
    },
    async active(project) {
      const dir=await projectRoot(project);
      try { const version=versionId(await readFile(join(dir,"active"),"utf8")); await readManifest(dir,version); return version; }
      catch(e) { if(e.code==="ENOENT")return null; throw e; }
    },
    async read(project,version,name) {
      const dir=await projectRoot(project);
      const manifest=await readManifest(dir,version);
      const item=manifest.find(entry=>entry.name===safeFile(name));
      if(!item) throw Error("Artifact not found");
      const target=join(dir,version,"files",name);
      if(await realpath(target)!==target || !(await lstat(target)).isFile()) throw Error("Invalid artifact storage");
      const bytes=await readFile(target);
      if(bytes.length!==item.bytes || digest(bytes)!==item.sha256) throw Error("Artifact integrity failure");
      return bytes;
    },
    async deactivate(project) {
      const dir=await projectRoot(project);
      await rm(join(dir,"active"),{force:true});
    }
  };
}
