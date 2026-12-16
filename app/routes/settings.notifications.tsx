import type { Route } from "./+types/settings.notifications"
import { data } from "react-router"
import { readEmailForm } from "~/lib/settings.server"

export async function loader({ context }: Route.LoaderArgs) {
  const row = await context.cloudflare.env.DB
    .prepare("SELECT resend_api_key, from_email, to_email FROM settings WHERE id = 'global'")
    .first<{ resend_api_key: string; from_email: string; to_email: string }>()

  return data({
    settings: {
      keySet: Boolean(row?.resend_api_key),
      keyLast4: row?.resend_api_key?.slice(-4) ?? "",
      from_email: row?.from_email ?? "",
      to_email: row?.to_email ?? "",
    },
  })
}

export async function action({ request, context }: Route.ActionArgs) {
  const database = context.cloudflare.env.DB

  if (request.method === "DELETE") {
    await database.prepare("DELETE FROM settings WHERE id = 'global'").run()
    return data({ success: true, error: "" }, { status: 200 })
  }
  if (request.method !== "POST") {
    return data({ success: false, error: "Method not allowed" }, { status: 405 })
  }

  const config = await readEmailForm(request, database)
  if (!config) {
    return data({ success: false, error: "Fill in the API key, From and To addresses" }, { status: 400 })
  }
  await database
    .prepare(
      "INSERT INTO settings (id, resend_api_key, from_email, to_email, updated_at) VALUES ('global', ?, ?, ?, ?) " +
        "ON CONFLICT (id) DO UPDATE SET resend_api_key = excluded.resend_api_key, from_email = excluded.from_email, " +
        "to_email = excluded.to_email, updated_at = excluded.updated_at"
    )
    .bind(config.apiKey, config.from, config.to, Date.now())
    .run()
  return data({ success: true, error: "" }, { status: 200 })
}
