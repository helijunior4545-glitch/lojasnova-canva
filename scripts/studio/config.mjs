import { validatePublisher } from "./publisher-policy.mjs";
import { validateStorage } from "./storage-policy.mjs";
import { inspectServiceToken } from "./token-policy.mjs";
// Standalone, dependency-free validation for Studio deployments.
export function validate(env) {
  const errors = [];
  const requireValue = (name) => {
    if (!env[name]?.trim()) errors.push(name + " is required");
  };
  const secret = (name) => {
    requireValue(name);
    if (env[name] && (env[name].length < 32 || /^(.)\1+$/.test(env[name]) || /^(change.?me|example|password|webstudio|jwtsecret)/i.test(env[name]))) errors.push(name + " must be a unique strong secret");
  };
  const url = (name, protocols) => {
    requireValue(name);
    try {
      const u = new URL(env[name]);
      if (!protocols.includes(u.protocol)) throw Error();
      return u;
    } catch {
      errors.push(name + " has an invalid URL or scheme");
    }
  };
  if (env.NODE_ENV !== "production") errors.push("NODE_ENV must be production");
  if (env.DEPLOYMENT_ENVIRONMENT !== "production") errors.push("DEPLOYMENT_ENVIRONMENT must be production");
  if (env.DEV_LOGIN !== "false") errors.push("DEV_LOGIN must be false");
  if (env.NODE_TLS_REJECT_UNAUTHORIZED === "0") errors.push("TLS verification must remain enabled");
  secret("AUTH_SECRET");
  secret("AUTH_WS_CLIENT_SECRET");
  requireValue("AUTH_WS_CLIENT_ID");
  if (env.AUTH_WS_CLIENT_ID === "12345") errors.push("Default OAuth client ID is forbidden");
  const db = url("DATABASE_URL", ["postgresql:", "postgres:"]);
  const direct = url("DIRECT_URL", ["postgresql:", "postgres:"]);
  for (const u of [db, direct]) {
    if (u && (!u.password || ["pass","password","postgres"].includes(u.password.toLowerCase()))) errors.push("Database credentials must not use defaults");
  }
  const rest = url("POSTGREST_URL", ["http:", "https:"]);
  requireValue("POSTGREST_API_KEY");
  if (!inspectServiceToken(env.POSTGREST_API_KEY)) errors.push("POSTGREST_API_KEY must be a non-admin service JWT with sufficient remaining validity");
  if (env.CANVAS_POSTGREST_JWT_SECRET) errors.push("JWT signing key must not be present in the builder");
  if (env.AUTH_SECRET && env.AUTH_SECRET === env.AUTH_WS_CLIENT_SECRET) errors.push("Authentication secrets must be distinct");
  if (rest && ["localhost","127.0.0.1"].includes(rest.hostname)) errors.push("Configure the internal PostgREST service address");
  const origin = url("DEPLOYMENT_URL", ["https:"]);
  if (origin && (origin.pathname !== "/" || origin.search || origin.hash || origin.username || origin.password || env.DEPLOYMENT_URL.endsWith("/"))) errors.push("DEPLOYMENT_URL must be an HTTPS origin without trailing slash");
  // Studio owns deployment. Never inherit the upstream hosting environment.
  for (const name of ["VERCEL","VERCEL_ENV","VERCEL_URL","VERCEL_TOKEN"]) {
    if (env[name]) errors.push(name + " must not be configured for Studio");
  }
  for (const name of ["DEPLOYMENT_URL","BUILD_ORIGIN","TRPC_SERVER_URL","PUBLISHER_ENDPOINT"]) {
    if (!env[name]) continue;
    try {
      const host = new URL(env[name]).hostname.toLowerCase();
      if (["webstudio.is","wstd.work","wstd.io","wstd.live","wstd.dev","vercel.app"].some(domain => host === domain || host.endsWith("." + domain))) errors.push(name + " must use independent Studio infrastructure");
    } catch { errors.push(name + " is not a valid URL"); }
  }
  const github = Boolean(env.GH_CLIENT_ID && env.GH_CLIENT_SECRET);
  const google = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  if (Boolean(env.GH_CLIENT_ID) !== Boolean(env.GH_CLIENT_SECRET)) errors.push("GitHub OAuth credentials must be paired");
  if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) errors.push("Google OAuth credentials must be paired");
  if (!github && !google) errors.push("Configure at least one OAuth provider");
  const port = Number(env.PORT ?? "8000");
  if (!Number.isInteger(port) || port < 1024 || port > 65535) errors.push("PORT must be an unprivileged TCP port");
  if (env.HOST !== "0.0.0.0") errors.push("HOST must be 0.0.0.0");
  return [...errors, ...validateStorage(env), ...validatePublisher(env)];
}
