import { test } from "node:test";
import assert from "node:assert/strict";
import { validate } from "./config.mjs";
import { issueToken } from "./postgrest-token.mjs";
const valid = {
  CANVAS_STORAGE_MODE:"local", CANVAS_DATA_DIR:"/data/canvas", CANVAS_REPLICAS:"1",
  NODE_ENV: "production", DEPLOYMENT_ENVIRONMENT: "production", DEV_LOGIN: "false",
  AUTH_SECRET: "synthetic-test-value-not-for-real-deployment-1",
  AUTH_WS_CLIENT_SECRET: "synthetic-test-value-not-for-real-deployment-2",
  AUTH_WS_CLIENT_ID: "canvas-test",
  DATABASE_URL: "postgresql://canvas:synthetic-db-password@db/canvas",
  DIRECT_URL: "postgresql://canvas:synthetic-db-password@db/canvas",
  POSTGREST_URL: "http://postgrest:3000", POSTGREST_API_KEY: issueToken("synthetic-only-signing-secret-for-unit-testing"),
  DEPLOYMENT_URL: "https://canvas.example.org", GH_CLIENT_ID: "test",
  GH_CLIENT_SECRET: "test", HOST: "0.0.0.0", PORT: "8000",
};
test("accepts complete synthetic configuration", () => assert.deepEqual(validate(valid), []));
for (const [key,value] of Object.entries({
  DEV_LOGIN:"true", NODE_ENV:"development", DEPLOYMENT_ENVIRONMENT:"preview",
  AUTH_SECRET:"0000", AUTH_WS_CLIENT_ID:"12345", AUTH_WS_CLIENT_SECRET:"12345678",
  DATABASE_URL:"postgresql://postgres:pass@db/webstudio", DIRECT_URL:"invalid",
  POSTGREST_API_KEY:"", POSTGREST_URL:"http://localhost:3000",
  DEPLOYMENT_URL:"http://canvas.example.org", GH_CLIENT_SECRET:"",
  HOST:"127.0.0.1", PORT:"80", NODE_TLS_REJECT_UNAUTHORIZED:"0"
})) test("rejects unsafe "+key, () => assert.ok(validate({...valid,[key]:value}).length));
test("does not echo credential values", () => assert.ok(!validate({...valid, AUTH_SECRET:"short-secret"}).join(" ").includes("short-secret")));

test("rejects shared authentication secrets", () => assert.ok(validate({...valid, AUTH_WS_CLIENT_SECRET:valid.AUTH_SECRET}).length));
test("rejects signing secret in builder", () => assert.ok(validate({...valid, CANVAS_POSTGREST_JWT_SECRET:"not-for-builder"}).length));

test("rejects inherited Vercel environment",()=>assert.ok(validate({...valid,VERCEL:"1"}).length));
test("rejects upstream service origins",()=>{for(const name of ["DEPLOYMENT_URL","BUILD_ORIGIN","TRPC_SERVER_URL","PUBLISHER_ENDPOINT"]) assert.ok(validate({...valid,[name]:"https://publisher.webstudio.is"}).length);});
