import { createRequestHandler } from "react-router";
import type { Identity, SigninEnv } from "./crige-signin.ts";
import { gate, publicResponse } from "./gate.ts";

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
    const open = publicResponse(request, env, ctx);
    if (open) return open;

    // Everything else needs Crige sign-in.
    const user = await gate(request, env as Env & SigninEnv);
    if (user instanceof Response) return user;
    return requestHandler(request, { cloudflare: { env, ctx }, user });
  },
} satisfies ExportedHandler<Env>;
