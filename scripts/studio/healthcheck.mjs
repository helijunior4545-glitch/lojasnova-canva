// Liveness only: database and project readiness require separate acceptance checks.
try {
  const response = await fetch("http://127.0.0.1:" + (process.env.PORT || "8000") + "/", {
    redirect: "manual", signal: AbortSignal.timeout(4000),
  });
  await response.body?.cancel();
  process.exit(response.status >= 200 && response.status < 400 ? 0 : 1);
} catch { process.exit(1); }
