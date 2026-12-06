import { checkBackend } from "./check-backend.mjs";
import { prepareStorage } from "./prepare-storage.mjs";
import { spawn } from "node:child_process";
import { validate } from "./config.mjs";
const errors = validate(process.env);
if (errors.length) {
  for (const error of errors) console.error("[canvas] " + error);
  process.exit(78);
}
try { await prepareStorage(process.env); }
catch { console.error("[canvas] Storage preparation failed; verify volume permissions and configuration"); process.exit(78); }
if (process.getuid?.() !== 10001 || process.getgid?.() !== 10001) {
  console.error("[canvas] Runtime must use UID/GID 10001"); process.exit(78);
}
let backendReady = false;
for (let attempt = 0; attempt < 12; attempt++) {
  if (await checkBackend(process.env)) { backendReady = true; break; }
  if (attempt < 11) await new Promise(resolve => setTimeout(resolve, 3000));
}
if (!backendReady) { console.error("[canvas] Backend readiness failed; verify migration, grants and token"); process.exit(78); }
const child = spawn("pnpm", ["--filter=@webstudio-is/builder", "start"], {
  stdio: "inherit", env: process.env,
});
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => child.kill(signal));
child.on("error", (err) => { console.error(err.message); process.exitCode = 1; });
child.on("exit", (code, signal) => { process.exitCode = code ?? (signal === "SIGTERM" ? 143 : 1); });
