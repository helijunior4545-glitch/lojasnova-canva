import { test } from "node:test";
import assert from "node:assert/strict";
import { probeDeniedAccess } from "./smoke-auth.mjs";
const env = { POSTGREST_URL: "http://postgrest:3000" };
test("requires explicit denial for both anonymous and invalid credentials", async () => {
  const calls = [];
  const result = await probeDeniedAccess(env, async (url, options) => {
    calls.push(options);
    assert.equal(url.pathname, "/UserProduct");
    return new Response(null, { status: calls.length === 1 ? 401 : 403 });
  });
  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].headers.Authorization, undefined);
  assert.equal(calls[1].headers.Authorization, "Bearer invalid-smoke-token");
  assert.equal(calls[1].redirect, "error");
});
for (const status of [200, 302, 404, 429, 500, 503]) {
  test("does not treat HTTP " + status + " as authorization denial", async () => {
    assert.deepEqual(await probeDeniedAccess(env, async () => new Response(null, { status })),
      { ok: false, stage: "anonymous", code: status });
  });
}
test("fails if invalid token is accepted after anonymous denial", async () => {
  let calls = 0;
  assert.deepEqual(await probeDeniedAccess(env, async () => new Response(null, { status: ++calls === 1 ? 401 : 200 })),
    { ok: false, stage: "invalid_token", code: 200 });
});
test("network failure is not authorization denial", async () => {
  assert.deepEqual(await probeDeniedAccess(env, async () => { throw Error("secret"); }),
    { ok: false, stage: "anonymous", code: "unreachable" });
});
test("missing configuration fails closed", async () => {
  assert.deepEqual(await probeDeniedAccess({}), { ok: false, stage: "configuration" });
});
