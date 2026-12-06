import {readdir,lstat,readFile,realpath} from "node:fs/promises";
import {join,resolve} from "node:path";
import {createPublicationStore} from "./publication-store.mjs";
const limit=100*1024*1024;
// Accept output only from a trusted, isolated generator after it has exited.
export async function importStaticBuild({store,project,directory}) {
  const root=resolve(directory);
  if(await realpath(root)!==root || !(await lstat(root)).isDirectory()) throw Error("Invalid build output directory");
  const artifacts=new Map();
  let total=0, entries=0;
  async function walk(relative="",depth=0) {
    if(depth>32) throw Error("Build directory nesting limit exceeded");
    for(const entry of await readdir(join(root,relative),{withFileTypes:true})) {
      if(++entries>10000) throw Error("Build entry limit exceeded");
      if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(entry.name)) throw Error("Invalid output filename");
      const name=relative?relative+"/"+entry.name:entry.name;
      const path=join(root,name);
      const stat=await lstat(path);
      if(stat.isSymbolicLink()) throw Error("Symlink in build output");
      if(stat.isDirectory()) {await walk(name,depth+1);continue;}
      if(!stat.isFile() || stat.nlink!==1) throw Error("Unsupported build output entry");
      if(await realpath(path)!==path) throw Error("Invalid artifact path");
      if(artifacts.size>=5000 || total+stat.size>limit) throw Error("Build output limit exceeded");
      const data=await readFile(path);
      total+=data.length;
      if(total>limit || data.length!==stat.size) throw Error("Build output changed or exceeded limit");
      artifacts.set(name,data);
    }
  }
  await walk();
  // Staging deliberately does not activate. Ownership and release approval are caller responsibilities.
  return await store.stage(project,artifacts);
}
