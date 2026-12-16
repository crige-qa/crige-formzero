/** The endpoint websites post their forms to: POST /f/:formId (also /api/forms/:formId/submissions, for local use). */
import { sendEmail } from "./email.ts";
import { page } from "./pages.ts";

export const HONEYPOT_FIELD = "_gotcha";
const MAX_BODY_BYTES = 100 * 1024;
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 10 * 60 * 1000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
  "Access-Control-Max-Age": "86400",
};

/** The body, or null when it is larger than the limit. */
async function readLimited(request: Request): Promise<Uint8Array | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return null;
  if (!request.body) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    body.set(c, offset);
    offset += c.byteLength;
  }
  return body;
}

/** Counts this request against its address. Only a salted hash of the address is stored. */
async function overRateLimit(db: D1Database, ip: string): Promise<boolean> {
  await db
    .prepare("INSERT OR IGNORE INTO app_secrets (name, value) VALUES ('ip_salt', ?)")
    .bind(crypto.randomUUID())
    .run();
  const salt = await db.prepare("SELECT value FROM app_secrets WHERE name = 'ip_salt'").first<string>("value");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${ip}`));
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  const window = Math.floor(Date.now() / RATE_WINDOW_MS) * RATE_WINDOW_MS;
  await db.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(window).run();
  const count = await db
    .prepare(
      "INSERT INTO rate_limits (ip_hash, window_start, count) VALUES (?, ?, 1) " +
        "ON CONFLICT (ip_hash, window_start) DO UPDATE SET count = count + 1 RETURNING count"
    )
    .bind(hash, window)
    .first<number>("count");
  return (count ?? 0) > RATE_LIMIT;
}

/** Only absolute http(s) addresses are redirected to. */
function webUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export async function handleSubmission(
  request: Request,
  env: { DB: D1Database },
  ctx: { waitUntil(p: Promise<unknown>): void },
  formId: string
): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });
  }

  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  const isJson =
    contentType.includes("application/json") ||
    (request.headers.get("accept") ?? "").includes("application/json");
  const fail = (status: number, title: string, message: string) =>
    isJson
      ? Response.json({ success: false, error: message }, { status, headers: corsHeaders })
      : page(status, title, message, corsHeaders);
  const succeed = (id: string) => {
    if (isJson) return Response.json({ success: true, id }, { status: 201, headers: corsHeaders });
    const target =
      webUrl(new URL(request.url).searchParams.get("redirect")) ?? webUrl(request.headers.get("referer"));
    if (target) return new Response(null, { status: 303, headers: { Location: target } });
    return page(200, "Submission successful", "Thank you. Your message has been received.");
  };

  try {
    // Behind Crige the front puts the real client address here. Without it everyone shares one bucket:
    // other address headers (X-Forwarded-For, X-Real-IP) can be made up by the sender.
    const ip = request.headers.get("cf-connecting-ip")?.trim() || "unknown";
    if (await overRateLimit(env.DB, ip)) {
      return fail(429, "Too many submissions", "Too many submissions. Please try again in a few minutes.");
    }

    const form = await env.DB.prepare("SELECT name FROM forms WHERE id = ?").bind(formId).first<{ name: string }>();
    if (!form) return fail(404, "Form not found", "This form does not exist. Please check the form address.");

    const body = await readLimited(request);
    if (!body) return fail(413, "Too large", "The submission is larger than 100 KB.");

    let fields: Record<string, unknown>;
    try {
      if (contentType.includes("application/json")) {
        const parsed = JSON.parse(new TextDecoder().decode(body));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
        fields = parsed;
      } else if (
        contentType.includes("application/x-www-form-urlencoded") ||
        contentType.includes("multipart/form-data")
      ) {
        const original = request.headers.get("content-type")!;
        const formData = await new Response(body as BufferSource, { headers: { "Content-Type": original } }).formData();
        fields = {};
        for (const [key, value] of formData as unknown as Iterable<[string, string | File]>) {
          if (typeof value === "string") fields[key] = value;
          else if (value.size > 0) fields[key] = `(file not stored: ${value.name})`;
        }
      } else {
        return fail(415, "Unsupported format", "The format of this submission is not supported.");
      }
    } catch {
      return fail(400, "Could not read the form", "The submission could not be read.");
    }

    // Honeypot: people never see this field. Answer as if it worked, store nothing.
    if (String(fields[HONEYPOT_FIELD] ?? "").trim()) return succeed(crypto.randomUUID());
    delete fields[HONEYPOT_FIELD];

    if (!Object.values(fields).some((v) => v !== null && String(v).trim() !== "")) {
      return fail(400, "Nothing to send", "The form is empty. Please fill it in and try again.");
    }

    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO submissions (id, form_id, data, created_at) VALUES (?, ?, ?, ?)")
      .bind(id, formId, JSON.stringify(fields), Date.now())
      .run();

    ctx.waitUntil(
      (async () => {
        const s = await env.DB.prepare(
          "SELECT resend_api_key, from_email, to_email FROM settings WHERE id = 'global'"
        ).first<{ resend_api_key: string; from_email: string; to_email: string }>();
        if (!s?.resend_api_key || !s.from_email || !s.to_email) return;
        const result = await sendEmail(
          { apiKey: s.resend_api_key, from: s.from_email, to: s.to_email },
          `New submission for "${form.name}"`,
          `You have a new submission for your form "${form.name}".`,
          fields
        );
        if (!result.success) console.error("Notification email failed:", result.error);
      })().catch(() => console.error("Notification email failed"))
    );

    return succeed(id);
  } catch (error) {
    console.error("Error processing form submission:", error);
    return fail(500, "Something went wrong", "We could not process your submission. Please try again later.");
  }
}
