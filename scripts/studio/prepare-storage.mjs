import { mkdir, mkdtemp, writeFile, readFile, rm, realpath } from "node:fs/promises";
import { join } from "node:path";
import { validateStorage } from "./storage-policy.mjs";
export async function prepareStorage(env) {
  const errors = validateStorage(env);
  if (errors.length) throw new Error(errors.join("; "));
  if (env.CANVAS_STORAGE_MODE !== "local") return;
  const root = env.CANVAS_DATA_DIR;
  await mkdir(root, {recursive:true,mode:0o700});
  if (await realpath(root) !== root) throw new Error("Storage directory must not be a symlink");
  for (const name of ["assets","uploads"]) {
    const dir = join(root,name);
    await mkdir(dir,{recursive:true,mode:0o700});
    if (await realpath(dir) !== dir) throw new Error("Storage directory must not be a symlink");
    const probe = await mkdtemp(join(dir,".probe-"));
    try {
      await writeFile(join(probe,"check"),"canvas",{flag:"wx",mode:0o600});
      if (await readFile(join(probe,"check"),"utf8") !== "canvas") throw new Error("Storage probe failed");
    } finally { await rm(probe,{recursive:true,force:true}); }
  }
}
