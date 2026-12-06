import { readiness } from "./readiness.mjs";
process.exit(await readiness() ? 0 : 1);
