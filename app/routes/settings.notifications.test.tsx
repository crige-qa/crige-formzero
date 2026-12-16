import type { Route } from "./+types/settings.notifications.test"
import { data } from "react-router"
import { readEmailForm } from "~/lib/settings.server"
import { sendEmail } from "../../workers/email.ts"

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return data({ success: false, error: "Method not allowed" }, { status: 405 })
  }
  const config = await readEmailForm(request, context.cloudflare.env.DB)
  if (!config) {
    return data({ success: false, error: "Fill in the API key, From and To addresses" }, { status: 400 })
  }
  const result = await sendEmail(config, "FormZero test email", "Your email notification settings work.")
  return data(
    { success: result.success, error: result.error ?? "" },
    { status: result.success ? 200 : 400 }
  )
}
