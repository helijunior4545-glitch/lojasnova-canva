import { readinessStatus } from "./readiness.mjs";
const result=await readinessStatus();
if(process.argv.includes("--diagnostic")) console.log(JSON.stringify(result));
process.exit(result.ok?0:1);
