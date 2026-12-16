/** Reads the notification form, falling back to the stored key when the key box is left empty. */
export async function readEmailForm(request: Request, db: D1Database) {
  const form = await request.formData()
  const text = (name: string) => String(form.get(name) ?? "").trim()
  const stored = await db
    .prepare("SELECT resend_api_key FROM settings WHERE id = 'global'")
    .first<string>("resend_api_key")
  const apiKey = text("resend_api_key") || stored || ""
  const from = text("from_email")
  const to = text("to_email")
  return apiKey && from && to ? { apiKey, from, to } : null
}
