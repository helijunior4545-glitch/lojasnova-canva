// Inspect claims only. PostgREST verifies the cryptographic signature.
export function inspectServiceToken(token, now = Math.floor(Date.now()/1000)) {
  try {
    if (typeof token !== "string" || token.length > 8192) return false;
    const parts = token.split(".");
    if (parts.length !== 3 || parts.some(p => !/^[A-Za-z0-9_-]+$/.test(p))) return false;
    const [header, claims] = parts.slice(0,2).map(p => JSON.parse(Buffer.from(p,"base64url").toString("utf8")));
    return header.alg === "HS256" && claims.role === "canvas_api" &&
      Number.isSafeInteger(claims.iat) && Number.isSafeInteger(claims.exp) &&
      claims.iat <= now + 30 && claims.exp > now + 60 &&
      claims.exp - claims.iat >= 60 && claims.exp - claims.iat <= 86400;
  } catch { return false; }
}
