import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { issueToken } from "./postgrest-token.mjs";
const secret = "synthetic-only-secret-for-unit-testing-012345";
test("token has fixed non-admin role and bounded expiry", () => {
  const [header,payload,signature] = issueToken(secret, 1000, 600).split(".");
  assert.deepEqual(JSON.parse(Buffer.from(header,"base64url")), {alg:"HS256",typ:"JWT"});
  assert.deepEqual(JSON.parse(Buffer.from(payload,"base64url")), {role:"canvas_api",iat:1000,exp:1600});
  assert.equal(signature,createHmac("sha256",secret).update(header+"."+payload).digest("base64url"));
});
test("rejects weak secrets",()=>{for(const s of ["short","x".repeat(32),undefined]) assert.throws(()=>issueToken(s));});
test("rejects invalid lifetime",()=>{for(const t of [0,-1,86401,NaN,1.5]) assert.throws(()=>issueToken(secret,1000,t));});
