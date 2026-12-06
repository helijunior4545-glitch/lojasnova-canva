import { test } from "node:test";
import assert from "node:assert/strict";
import { safeLoginReturnTo } from "../../apps/builder/app/services/login-return-to.server.ts";
const origin = "https://canvas.example.org";
test("keeps local dashboard paths and query strings", () => {
  assert.equal(safeLoginReturnTo("/dashboard?tab=recent", origin), origin + "/dashboard?tab=recent");
});
test("preserves the same-origin internal OAuth authorization flow", () => {
  const url = origin + "/oauth/ws/authorize?state=synthetic&redirect_uri=https%3A%2F%2Fp-project.canvas.example.org%2Fauth%2Fws%2Fcallback";
  assert.equal(safeLoginReturnTo(url, origin), url);
});
for (const value of [null, {}, "", "//evil.example", "https://evil.example", "https://canvas.example.org.evil.example", "http://canvas.example.org", "https://canvas.example.org:8443", "https://user@canvas.example.org/dashboard", "javascript:alert(1)", "data:text/plain,test", "/\\evil.example", "/\n/evil.example", " https://canvas.example.org/dashboard", "dashboard"]) {
  test("rejects unsafe return destination " + JSON.stringify(value), () => {
    assert.equal(safeLoginReturnTo(value, origin), null);
  });
}
test("canonicalizes local double-slash path after dot normalization safely", () => {
  assert.equal(safeLoginReturnTo("/a/..//evil.example", origin), origin + "//evil.example");
});
test("rejects invalid configured origin", () => {
  assert.equal(safeLoginReturnTo("/dashboard", "invalid"), null);
});
