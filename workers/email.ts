/** Email notifications through Resend's HTTP API. */
import { escapeHtml } from "./pages.ts";

export type EmailConfig = { apiKey: string; from: string; to: string };

export async function sendEmail(
  config: EmailConfig,
  subject: string,
  intro: string,
  fields: Record<string, unknown> = {}
): Promise<{ success: boolean; error?: string }> {
  const rows = Object.entries(fields).map(
    ([k, v]) => [k, typeof v === "object" ? JSON.stringify(v) : String(v)] as const
  );
  const text = [intro, "", ...rows.map(([k, v]) => `${k}: ${v}`)].join("\n");
  const html = `<p>${escapeHtml(intro)}</p><table cellpadding="6">${rows
    .map(([k, v]) => `<tr><th align="left" valign="top">${escapeHtml(k)}</th><td style="white-space:pre-wrap">${escapeHtml(v)}</td></tr>`)
    .join("")}</table>`;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: config.from, to: [config.to], subject, text, html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return { success: true };
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    return { success: false, error: body?.message ?? `Resend answered with status ${response.status}` };
  } catch {
    return { success: false, error: "Could not reach Resend" };
  }
}
