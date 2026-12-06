// Create an original, empty compatibility module in an isolated build context.
// Never run against a developer checkout or redistribute the upstream package.
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { resolve, join } from "node:path";
const root = resolve(process.argv[2] ?? ".");
if (process.env.CANVAS_ISOLATED_BUILD !== "true") throw Error("Requires isolated build context");
const dir = join(root,"packages/sdk-components-animation");
const entries = await readdir(dir);
if (entries.some(name => name !== "package.json")) throw Error("Animation source must be excluded from the build context");
const original = JSON.parse(await readFile(join(dir,"package.json"),"utf8"));
if (original.name !== "@webstudio-is/sdk-components-animation") throw Error("Unexpected workspace identity");
// Retain dependency declarations solely for frozen lockfile compatibility.
const manifest = {name:original.name, version:original.version, private:true, type:"module", license:"AGPL-3.0-or-later", description:"LojasNova empty compatibility workspace; no animation implementation", dependencies:original.dependencies, devDependencies:original.devDependencies, peerDependencies:original.peerDependencies, exports:Object.fromEntries([".","./components","./metas","./templates"].map(key=>[key,"./empty.js"])), scripts:{build:"node --check empty.js"}};
await writeFile(join(dir,"package.json"),JSON.stringify(manifest,null,2)+"\n");
await writeFile(join(dir,"empty.js"),"// SPDX-License-Identifier: AGPL-3.0-or-later\n// Intentionally provides no animation components.\nexport {};\n");
console.log("Optional animation implementation excluded from isolated build");
