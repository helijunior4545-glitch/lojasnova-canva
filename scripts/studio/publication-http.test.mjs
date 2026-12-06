import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createPublicationStore} from "./publication-store.mjs";
import {createPublicationHandler} from "./publication-http.mjs";
async function setup(t){const dir=await mkdtemp(join(tmpdir(),"canvas-http-"));t.after(()=>rm(dir,{recursive:true,force:true}));const store=await createPublicationStore(dir);const a=await store.stage("one",new Map([["index.html",Buffer.from("first")],["assets/site.css",Buffer.from("body{}")]]));await store.activate("one",a);return {store,handle:createPublicationHandler({store,resolveProject:host=>host==="site.example.org"?"one":null})};}
test("serves active HTML and CSS",async t=>{const {handle}=await setup(t);const r=await handle(new Request("https://site.example.org/"));assert.equal(r.status,200);assert.equal(await r.text(),"first");assert.match(r.headers.get("content-type"),/text\/html/);assert.equal((await handle(new Request("https://site.example.org/assets/site.css"))).status,200);});
test("denies unknown hosts and missing files",async t=>{const {handle}=await setup(t);for(const url of ["https://other.example.org/","https://site.example.org/missing.html","https://site.example.org/%2e%2e%2fsecret.html"])assert.equal((await handle(new Request(url))).status,404);});
test("HEAD and method restrictions",async t=>{const {handle}=await setup(t);const r=await handle(new Request("https://site.example.org/",{method:"HEAD"}));assert.equal(r.status,200);assert.equal(await r.text(),"");assert.equal((await handle(new Request("https://site.example.org/",{method:"POST"}))).status,405);});
test("activation changes served content and deactivation removes it",async t=>{const {store,handle}=await setup(t);const b=await store.stage("one",new Map([["index.html",Buffer.from("second")]]));await store.activate("one",b);assert.equal(await (await handle(new Request("https://site.example.org/"))).text(),"second");await store.deactivate("one");assert.equal((await handle(new Request("https://site.example.org/"))).status,404);});
