import { useState } from "react"
import type { Form } from "#/types/form"
import { FormSwitcher } from "#/components/form-switcher"
import { FormNav } from "#/components/form-nav"
import { Settings } from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarRail,
} from "#/components/ui/sidebar"
import { SettingsDialog } from "#/components/settings-dialog"

type AppSidebarProps = {
  forms: Form[]
  user: { email: string; name: string }
} & React.ComponentProps<typeof Sidebar>

export function AppSidebar({ forms, user, ...props }: AppSidebarProps) {
  const userInitial = user.name.charAt(0).toUpperCase()
  const [settingsOpen, setSettingsOpen] = useState(false)

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <FormSwitcher forms={forms} />
      </SidebarHeader>
      <SidebarContent>
        <FormNav />
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => setSettingsOpen(true)}>
              <Settings />
              <span>Email notifications</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <div title={`Signed in as ${user.email}`}>
                <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg font-semibold">
                  {userInitial}
                </div>
                <div className="grid flex-1 text-left text-xs leading-tight">
                  <span className="text-muted-foreground">Signed in as</span>
                  <span className="truncate font-semibold">{user.email}</span>
                </div>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </Sidebar>
  )
}
