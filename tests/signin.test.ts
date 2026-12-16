import { test, before } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { setKeySourceForTests } from "../workers/crige-signin.ts";
import { gate } from "../workers/gate.ts";

const env = { CRIGE_APP_ID: "testapp" };
let key: CryptoKey;

before(async () => {
  const pair = await generateKeyPair("ES256");
  key = pair.privateKey;
  setKeySourceForTests(pair.publicKey);
});

const token = (o: { aud?: string; iss?: string; exp?: number | string; sub?: string; key?: CryptoKey } = {}) =>
  new SignJWT({ email: "a@example.com", name: "A" })
    .setProtectedHeader({ alg: "ES256" })
    .setIssuer(o.iss ?? "https://accounts.crige.com")
    .setAudience(o.aud ?? "app.testapp")
    .setSubject(o.sub ?? "user-1")
    .setExpirationTime(o.exp ?? "5m")
    .sign(o.key ?? key);

const ask = (t?: string, e: object = env, url = "https://forms.example.com/forms") =>
  gate(new Request(url, { headers: t ? { "CRIGE-Identity": t } : {} }), e);
const status = async (p: ReturnType<typeof gate>) => {
  const r = await p;
  return r instanceof Response ? r.status : 200;
};

test("the right audience passes and gives the email", async () => {
  const r = await ask(await token());
  assert.ok(!(r instanceof Response));
  assert.equal(r.email, "a@example.com");
});
test("wrong audience, expired, wrong issuer, empty sub, other key and no token are refused", async () => {
  assert.equal(await status(ask(await token({ aud: "app.other" }))), 401);
  assert.equal(await status(ask(await token({ exp: Math.floor(Date.now() / 1000) - 60 }))), 401);
  assert.equal(await status(ask(await token({ iss: "https://evil.example.com" }))), 401);
  assert.equal(await status(ask(await token({ sub: "" }))), 401);
  assert.equal(await status(ask(await token({ key: (await generateKeyPair("ES256")).privateKey }))), 401);
  assert.equal(await status(ask()), 401);
});
test("a missing or blank CRIGE_APP_ID gives 503", async () => {
  assert.equal(await status(ask(await token(), {})), 503);
  assert.equal(await status(ask(await token(), { CRIGE_APP_ID: "  " })), 503);
});
test("DEV_LOCAL_JWKS is ignored for any host but this machine", async () => {
  const other = await generateKeyPair("ES256");
  const e = { ...env, DEV_LOCAL_JWKS: JSON.stringify({ keys: [await exportJWK(other.publicKey)] }) };
  const t = await token({ key: other.privateKey });
  assert.equal(await status(ask(t, e)), 401);
  assert.equal(await status(ask(t, e, "http://127.0.0.1:8787/forms")), 200);
});
