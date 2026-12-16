import { createRequestHandler } from "react-router";
import type { Identity, SigninEnv } from "./crige-signin.ts";
import { gate } from "./gate.ts";
import { handleSubmission } from "./submissions.ts";

declare module "react-router" {
  export interface AppLoadContext {
    cloudflare: {
      env: Env;
      ctx: ExecutionContext;
    };
    user: Identity;
  }
}

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE
);

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);

    // Public paths.
    if (pathname === "/api/health") return Response.json({ ok: true });
    const submission = /^\/api\/forms\/([^/]+)\/submissions\/?$/.exec(pathname);
    if (submission && !pathname.endsWith(".data")) {
      return handleSubmission(request, env, ctx, submission[1]!);
    }

    // Everything else needs Crige sign-in.
    const user = await gate(request, env as Env & SigninEnv);
    if (user instanceof Response) return user;
    return requestHandler(request, { cloudflare: { env, ctx }, user });
  },
} satisfies ExportedHandler<Env>;
