/**
 * Sign in with Crige (same checks as the Crige Sparkee app).
 *
 * On Crige every request that reaches the App carries a `CRIGE-Identity` header, a short-lived ES256
 * JWT signed by Crige. Keys come from https://accounts.crige.com/.well-known/jwks.json, issuer
 * https://accounts.crige.com, `exp` required, audience exactly `app.<CRIGE_APP_ID>`.
 */
import { createLocalJWKSet, createRemoteJWKSet, jwtVerify } from "jose";

const ISSUER = "https://accounts.crige.com";
const crigeKeys = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks.json`));

type KeySource = Parameters<typeof jwtVerify>[1];

/** Test hook: lets local tests verify against their own keys. Production uses Crige's keys. */
let keySource: KeySource = crigeKeys;
export function setKeySourceForTests(k: KeySource) {
  keySource = k;
}

export type Identity = { sub: string; email: string; name: string };
export type SigninEnv = { CRIGE_APP_ID?: string; DEV_LOCAL_JWKS?: string };

/** DEV_LOCAL_JWKS (a public key set as JSON) is honoured only for requests to this machine. */
function keysFor(request: Request, env: SigninEnv): KeySource {
  const host = new URL(request.url).hostname;
  if (env.DEV_LOCAL_JWKS && (host === "127.0.0.1" || host === "localhost")) {
    return createLocalJWKSet(JSON.parse(env.DEV_LOCAL_JWKS)) as unknown as KeySource;
  }
  return keySource;
}

export async function crigeIdentity(request: Request, env: SigninEnv): Promise<Identity | null> {
  const id = (env.CRIGE_APP_ID ?? "").trim();
  if (!id) return null;
  const token = request.headers.get("crige-identity");
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, keysFor(request, env), {
      issuer: ISSUER,
      audience: `app.${id}`,
      algorithms: ["ES256"],
      requiredClaims: ["exp", "sub"],
    });
    if (typeof payload.sub !== "string" || !payload.sub) return null;
    const email = typeof payload.email === "string" ? payload.email : "";
    const name = typeof payload.name === "string" ? payload.name : "";
    return { sub: payload.sub, email, name: name || email || "Team member" };
  } catch {
    return null;
  }
}
