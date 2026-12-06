import { test } from "node:test";
import assert from "node:assert/strict";
import { probeExternalHealth } from "./smoke-http.mjs";
const origin = "http://canvas-app:8000";
const response = (body = "ok\n", headers = {}, status = 200) =>
  new Response(body, { status, headers: { "cache-control": "no-store", ...headers } });
test("external probe needs no auth or browser metadata", async () => {
  assert.deepEqual(await probeExternalHealth(origin, async (url, options) => {
    assert.equal(String(url), origin + "/healthz");
    assert.equal(options.headers, undefined);
    assert.equal(options.redirect, "manual");
    return response();
  }), { ok: true, code: 200 });
});
for (const [name, makeResponse] of [
  ["redirect", () => response("", {location:"/login"}, 302)],
  ["cookie", () => response("ok\n", {"set-cookie":"synthetic=value"})],
  ["cacheable", () => response("ok\n", {"cache-control":"public"})],
  ["unexpected body", () => response("details")],
  ["forbidden", () => response("", {}, 403)],
  ["unavailable", () => response("", {}, 503)],
]) test("rejects " + name, async () => {
  assert.equal((await probeExternalHealth(origin, async () => makeResponse())).ok, false);
});
test("redacts network errors", async () => {
  assert.deepEqual(await probeExternalHealth(origin, async () => { throw Error("secret"); }),
    {ok:false, code:"unreachable"});
});
