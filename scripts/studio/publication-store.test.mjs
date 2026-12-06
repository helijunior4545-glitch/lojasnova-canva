import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createPublicationStore} from "./publication-store.mjs";
const artifacts=value=>new Map([["index.html",Buffer.from(value)],["assets/style.css",Buffer.from("body{}")]]);
async function fixture(t) {const root=await mkdtemp(join(tmpdir(),"canvas-publish-")); t.after(()=>rm(root,{recursive:true,force:true})); return {root,store:await createPublicationStore(root)};}
test("stage is deterministic and does not activate",async t=>{const {store}=await fixture(t);const v=await store.stage("one",artifacts("A"));assert.equal(v,await store.stage("one",artifacts("A")));assert.equal(await store.active("one"),null);assert.equal((await store.read("one",v,"index.html")).toString(),"A");});
test("activate, update, rollback and deactivate",async t=>{const {store}=await fixture(t);const a=await store.stage("one",artifacts("A"));const b=await store.stage("one",artifacts("B"));await store.activate("one",a);await store.activate("one",b);assert.equal(await store.active("one"),b);await store.activate("one",a);assert.equal(await store.active("one"),a);await store.deactivate("one");assert.equal(await store.active("one"),null);});
test("project isolation",async t=>{const {store}=await fixture(t);const a=await store.stage("one",artifacts("A"));await assert.rejects(store.activate("two",a));await assert.rejects(store.read("two",a,"index.html"));});
test("reject traversal in project, path and version",async t=>{const {store}=await fixture(t);await assert.rejects(store.stage("../escape",artifacts("A")));await assert.rejects(store.stage("one",new Map([...artifacts("A"),["../escape",Buffer.from("bad")]])));await assert.rejects(store.activate("one","../escape"));});
test("reject missing entrypoint",async t=>{const {store}=await fixture(t);await assert.rejects(store.stage("one",new Map([["style.css",Buffer.from("x")]])));});
test("detect modified artifact",async t=>{const {root,store}=await fixture(t);const a=await store.stage("one",artifacts("A"));await writeFile(join(root,"one",a,"files","index.html"),"B");await assert.rejects(store.read("one",a,"index.html"),/integrity/);});
test("detect modified manifest",async t=>{const {root,store}=await fixture(t);const a=await store.stage("one",artifacts("A"));await writeFile(join(root,"one",a,"manifest.json"),"[]");await assert.rejects(store.activate("one",a),/integrity/);});
