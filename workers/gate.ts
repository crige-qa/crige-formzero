/** Everything that is not public goes through here before the app sees it. */
import { crigeIdentity, type Identity, type SigninEnv } from "./crige-signin.ts";
import { page } from "./pages.ts";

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
