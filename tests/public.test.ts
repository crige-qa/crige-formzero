import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { gate, publicResponse } from "../workers/gate.ts";

const ORIGIN = "https://forms.example.com";

/** A fresh database from the real migration, behind the part of D1's interface the handler uses. */
function setup() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
  sqlite.exec("INSERT INTO forms (id, name, created_at, updated_at) VALUES ('contact', 'Contact', 0, 0)");
  const statement = (sql: string, args: any[] = []) => ({
    bind: (...a: any[]) => statement(sql, a),
    run: async () => sqlite.prepare(sql).run(...args),
    first: async (column?: string) => {
      const row = sqlite.prepare(sql).get(...args) as Record<string, unknown> | undefined;
      return row ? (column ? row[column] : row) : null;
    },
  });
  const env = { DB: { prepare: (sql: string) => statement(sql) } as unknown as D1Database };
  const stored = () => (sqlite.prepare("SELECT count(*) AS n FROM submissions").get() as { n: number }).n;
  return { env, stored };
}

const ctx = { waitUntil() {} };
const send = async (env: { DB: D1Database }, path: string, init: RequestInit = {}) => {
  const r = publicResponse(new Request(ORIGIN + path, init), env, ctx);
  assert.ok(r, `${path} should not need identity`);
  return r;
};
const post = (body: object, headers: Record<string, string> = {}): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body),
});

test("POST /f/:id is accepted anonymously, and so is the old address", async () => {
  const { env, stored } = setup();
  for (const path of ["/f/contact", "/api/forms/contact/submissions"]) {
    const r = await send(env, path, post({ name: "A" }));
    assert.equal(r.status, 201);
    assert.equal(r.headers.get("access-control-allow-origin"), "*");
  }
  assert.equal(stored(), 2);
});

test("an HTML form is redirected, and OPTIONS answers the CORS preflight", async () => {
  const { env } = setup();
  const r = await send(env, "/f/contact?redirect=https%3A%2F%2Fsite.example%2Fthanks", {
    method: "POST",
    body: new URLSearchParams({ name: "A" }),
  });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get("location"), "https://site.example/thanks");
  const preflight = await send(env, "/f/contact", { method: "OPTIONS" });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-methods"), "POST, OPTIONS");
});

test("a filled honeypot stores nothing", async () => {
  const { env, stored } = setup();
  const r = await send(env, "/f/contact", post({ name: "A", _gotcha: "bot" }));
  assert.equal(r.status, 201); // answered as if it worked, so bots learn nothing
  assert.equal(stored(), 0);
});

test("the rate limit is counted per CF-Connecting-IP", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 0 }); // stay inside one window
  const { env, stored } = setup();
  const from = async (ip: string, extra: Record<string, string> = {}) =>
    (await send(env, "/f/contact", post({ name: "A" }, { "CF-Connecting-IP": ip, ...extra }))).status;
  for (let i = 0; i < 10; i++) assert.equal(await from("203.0.113.1"), 201);
  assert.equal(await from("203.0.113.1"), 429);
  assert.equal(await from("203.0.113.1", { "X-Forwarded-For": "198.51.100.9" }), 429);
  assert.equal(await from("203.0.113.2"), 201);
  assert.equal(stored(), 11);
});

test("without CF-Connecting-IP, headers the sender makes up do not give a new bucket", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 0 });
  const { env } = setup();
  const statuses: number[] = [];
  for (let i = 0; i < 11; i++) {
    const headers = { "X-Forwarded-For": `198.51.100.${i}`, "X-Real-IP": `198.51.100.${i}` };
    statuses.push((await send(env, "/f/contact", post({ name: "A" }, headers))).status);
  }
  assert.deepEqual(statuses, [...Array(10).fill(201), 429]);
});

test("other paths under /f/ are not found and never reach the app", async () => {
  const { env } = setup();
  for (const path of ["/f/", "/f/contact/more", "/f/contact/more.data"]) {
    assert.equal((await send(env, path)).status, 404);
  }
});

test("dashboard routes still need identity", async () => {
  const { env } = setup();
  const paths = [
    "/", "/setup", "/forms", "/forms.data", "/f", "/forms/contact/submissions", "/forms/contact/integration",
    "/settings/notifications", "/settings/notifications/test", "/__manifest", "/f/../forms", "/f/%2e%2e/forms",
  ];
  for (const path of paths) {
    const request = new Request(ORIGIN + path);
    assert.equal(publicResponse(request, env, ctx), null, path);
    const r = await gate(request, { CRIGE_APP_ID: "testapp" });
    assert.ok(r instanceof Response, path);
    assert.equal(r.status, 401, path);
  }
});
