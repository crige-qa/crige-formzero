/** Public paths are answered here. Everything else needs Crige sign-in before the app sees it. */
import { crigeIdentity, type Identity, type SigninEnv } from "./crige-signin.ts";
import { page } from "./pages.ts";
import { handleSubmission } from "./submissions.ts";

/**
 * The answer to a request that needs no identity, or null when it has to go through `gate`.
 *
 * `/f/*` is what crige.json opens to anonymous visitors, so nothing under it ever reaches the app.
 * `/api/forms/:formId/submissions` is for local use: the Crige front does not let anonymous visitors reach it.
 */
export function publicResponse(
  request: Request,
  env: { DB: D1Database },
  ctx: { waitUntil(p: Promise<unknown>): void }
): Response | Promise<Response> | null {
  const { pathname } = new URL(request.url);
  if (pathname === "/api/health") return Response.json({ ok: true });
  const submission = /^\/(?:f\/([^/]+)|api\/forms\/([^/]+)\/submissions)\/?$/.exec(pathname);
  if (submission && !pathname.endsWith(".data")) {
    return handleSubmission(request, env, ctx, (submission[1] ?? submission[2])!);
  }
  if (pathname.startsWith("/f/")) return Response.json({ error: "Not found" }, { status: 404 });
  return null;
}

export async function gate(request: Request, env: SigninEnv): Promise<Identity | Response> {
  const isPageLoad =
    request.method === "GET" &&
    !new URL(request.url).pathname.endsWith(".data") &&
    (request.headers.get("accept") ?? "").includes("text/html");
  const refuse = (status: number, title: string, message: string) =>
    isPageLoad
      ? page(status, title, message)
      : Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

  if (!(env.CRIGE_APP_ID ?? "").trim()) {
    return refuse(503, "Not set up yet", "This app has not been set up by Crige yet");
  }
  const identity = await crigeIdentity(request, env);
  return identity ?? refuse(401, "Sign in needed", "Open this app from Crige to sign in.");
}
