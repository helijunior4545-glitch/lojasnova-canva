import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,symlink,rm,link} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {createPublicationStore} from "./publication-store.mjs";
import {importStaticBuild} from "./import-static-build.mjs";
import {createPublicationHandler} from "./publication-http.mjs";
async function setup(t){const root=await mkdtemp(join(tmpdir(),"canvas-import-"));t.after(()=>rm(root,{recursive:true,force:true}));const dir=join(root,"output");await mkdir(dir);const store=await createPublicationStore(join(root,"store"));await writeFile(join(dir,"index.html"),"<h1>Canvas</h1>");return {root,dir,store,project:"one",directory:dir};}
test("imports generated files, activates and serves",async t=>{const f=await setup(t);await mkdir(join(f.dir,"about"));await writeFile(join(f.dir,"about/index.html"),"about");const v=await importStaticBuild(f);assert.equal(await f.store.active("one"),null);await f.store.activate("one",v);const handler=createPublicationHandler({store:f.store,resolveProject:host=>host==="site.example.org"?"one":null});assert.equal(await (await handler(new Request("https://site.example.org/"))).text(),"<h1>Canvas</h1>");assert.equal(await (await handler(new Request("https://site.example.org/about/"))).text(),"about");});
test("rejects symlink output",async t=>{const f=await setup(t);await symlink(join(f.dir,"index.html"),join(f.dir,"other.html"));await assert.rejects(importStaticBuild(f),/Symlink/);});
test("rejects hardlink output",async t=>{const f=await setup(t);await link(join(f.dir,"index.html"),join(f.dir,"other.html"));await assert.rejects(importStaticBuild(f),/Unsupported/);});
test("rejects missing entrypoint",async t=>{const f=await setup(t);await rm(join(f.dir,"index.html"));await assert.rejects(importStaticBuild(f));});
test("rejects hidden output files",async t=>{const f=await setup(t);await writeFile(join(f.dir,".env"),"test");await assert.rejects(importStaticBuild(f),/filename/);});
