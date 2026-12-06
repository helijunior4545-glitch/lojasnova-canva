export function validatePublisher(env) {
  const errors = [];
  const mode = env.CANVAS_PUBLISH_MODE ?? "disabled";
  if (!["disabled","studio"].includes(mode)) return ["CANVAS_PUBLISH_MODE must be disabled or studio"];
  if (mode === "disabled") {
    if (env.TRPC_SERVER_URL || env.TRPC_SERVER_API_TOKEN) errors.push("Remote publishing must be disabled until a Studio publisher is configured");
    return errors;
  }
  try {
    const u = new URL(env.TRPC_SERVER_URL);
    if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash) throw Error();
    if (!env.CANVAS_PUBLISHER_ORIGIN || new URL(env.CANVAS_PUBLISHER_ORIGIN).origin !== u.origin) throw Error();
  } catch { errors.push("Studio publisher requires a trusted HTTPS service origin"); }
  if (!env.TRPC_SERVER_API_TOKEN || env.TRPC_SERVER_API_TOKEN.length < 32) errors.push("Studio publisher requires a strong service token");
  if (!env.PUBLISHER_HOST || !/^[a-z0-9]+(?:[.-][a-z0-9]+)*\.[a-z]{2,}$/i.test(env.PUBLISHER_HOST)) errors.push("Studio publisher requires a configured website hostname");
  if (env.PUBLISHER_HOST && ["webstudio.is","wstd.work","wstd.io","wstd.live","wstd.dev","vercel.app"].some(d=>env.PUBLISHER_HOST.toLowerCase()===d||env.PUBLISHER_HOST.toLowerCase().endsWith("."+d))) errors.push("Publisher host must belong to independent infrastructure");
  return errors;
}
