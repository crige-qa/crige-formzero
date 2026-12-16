import { useEffect } from "react"
import { useFetcher } from "react-router"
import { Input } from "#/components/ui/input"
import { Label } from "#/components/ui/label"
import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog"
import type { Settings } from "#/types/settings"

type Result = { success: boolean; error: string }

export function SettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const settingsFetcher = useFetcher<{ settings: Settings }>()
  const saveFetcher = useFetcher<Result>()
  const testFetcher = useFetcher<Result>()
  const settings = settingsFetcher.data?.settings

  useEffect(() => {
    if (open) settingsFetcher.load("/settings/notifications")
  }, [open])

  const sendTest = (form: HTMLFormElement | null) => {
    if (form) testFetcher.submit(new FormData(form), { method: "post", action: "/settings/notifications/test" })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Email notifications</DialogTitle>
          <DialogDescription>
            Get an email for every new submission, sent through your own Resend account (resend.com).
          </DialogDescription>
        </DialogHeader>
        {!settings ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : (
          <saveFetcher.Form method="post" action="/settings/notifications" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="resend_api_key">Resend API key</Label>
              <Input
                id="resend_api_key"
                name="resend_api_key"
                type="password"
                autoComplete="off"
                placeholder={settings.keySet ? `Set (ends in ${settings.keyLast4})` : "re_..."}
                required={!settings.keySet}
              />
              {settings.keySet && (
                <p className="text-sm text-muted-foreground">Leave empty to keep the saved key.</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="from_email">From address</Label>
              <Input
                id="from_email"
                name="from_email"
                placeholder="Forms <forms@yourdomain.com>"
                defaultValue={settings.from_email}
                required
              />
              <p className="text-sm text-muted-foreground">Must be on a domain you verified in Resend.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="to_email">Send notifications to</Label>
              <Input id="to_email" name="to_email" type="email" defaultValue={settings.to_email} required />
            </div>
            {[saveFetcher, testFetcher].map((f, i) =>
              f.state === "idle" && f.data ? (
                <p key={i} className={f.data.success ? "text-sm" : "text-sm text-destructive"}>
                  {f.data.success ? (i === 0 ? "Saved." : "Test email sent.") : f.data.error}
                </p>
              ) : null
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saveFetcher.state !== "idle"}>Save</Button>
              <Button
                type="button"
                variant="outline"
                disabled={testFetcher.state !== "idle"}
                onClick={(e) => sendTest(e.currentTarget.form)}
              >
                Send test email
              </Button>
              {settings.keySet && (
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive"
                  onClick={() => {
                    saveFetcher.submit(null, { method: "delete", action: "/settings/notifications" })
                    onOpenChange(false)
                  }}
                >
                  Turn off notifications
                </Button>
              )}
            </div>
          </saveFetcher.Form>
        )}
      </DialogContent>
    </Dialog>
  )
}
