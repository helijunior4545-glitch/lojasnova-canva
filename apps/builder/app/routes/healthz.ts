// Public liveness only. Never read a session, expose diagnostics or query the database here.
import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/server-runtime";

const headers = {
  "Cache-Control": "no-store",
  "Content-Type": "text/plain; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
};

export const loader = ({ request }: LoaderFunctionArgs) =>
  new Response(request.method === "HEAD" ? null : "ok\n", { status: 200, headers });

export const action = (_args: ActionFunctionArgs) =>
  new Response(null, { status: 405, headers: { ...headers, Allow: "GET, HEAD" } });
