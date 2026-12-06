import { createHmac } from "node:crypto";
import { pathToFileURL } from "node:url";
export function issueToken(secret, now = Math.floor(Date.now() / 1000), lifetime = 3600) {
  if (typeof secret !== "string" || Buffer.byteLength(secret) < 32 || /^(.)\1+$/.test(secret)) throw new Error("JWT signing secret must be at least 32 bytes and nontrivial");
  if (!Number.isSafeInteger(now) || now < 0 || !Number.isInteger(lifetime) || lifetime < 60 || lifetime > 86400) throw new Error("Invalid token lifetime");
  const enc = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const body = enc({ alg: "HS256", typ: "JWT" }) + "." + enc({ role: "canvas_api", iat: now, exp: now + lifetime });
  return body + "." + createHmac("sha256", secret).update(body).digest("base64url");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(issueToken(process.env.CANVAS_POSTGREST_JWT_SECRET)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
