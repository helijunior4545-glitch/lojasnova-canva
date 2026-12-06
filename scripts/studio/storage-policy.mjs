import { isAbsolute, normalize } from "node:path";
export function validateStorage(env) {
  const errors = [];
  const names = ["S3_ENDPOINT","S3_REGION","S3_ACCESS_KEY_ID","S3_SECRET_ACCESS_KEY","S3_BUCKET"];
  const present = names.filter(name => env[name]?.trim());
  const mode = env.CANVAS_STORAGE_MODE;
  if (mode !== "local" && mode !== "s3") errors.push("CANVAS_STORAGE_MODE must be local or s3");
  if (mode === "local") {
    if (present.length || env.S3_ACL) errors.push("Local storage cannot be combined with S3 settings");
    const dir = env.CANVAS_DATA_DIR;
    if (!dir || !isAbsolute(dir) || normalize(dir) !== dir || !dir.startsWith("/data/")) errors.push("CANVAS_DATA_DIR must be a canonical directory below /data");
    if (env.CANVAS_REPLICAS !== "1") errors.push("Local storage requires a single replica");
  }
  if (mode === "s3") {
    for (const name of names) if (!env[name]?.trim()) errors.push(name + " is required for S3 storage");
    try {
      const url = new URL(env.S3_ENDPOINT);
      if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw Error();
    } catch { errors.push("S3_ENDPOINT must be an HTTPS endpoint without embedded credentials"); }
    if (env.S3_ACL && env.S3_ACL !== "private") errors.push("Only private S3 ACL is permitted");
    if (env.S3_BUCKET && !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(env.S3_BUCKET)) errors.push("Invalid S3 bucket name");
  }
  if (env.MAX_UPLOAD_SIZE !== undefined && (!/^\d+$/.test(env.MAX_UPLOAD_SIZE) || Number(env.MAX_UPLOAD_SIZE) < 1 || Number(env.MAX_UPLOAD_SIZE) > 50)) errors.push("MAX_UPLOAD_SIZE must be an integer between 1 and 50 MiB");
  return errors;
}
