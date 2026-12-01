import { logout } from "@/app/admin/actions/auth"
import { AdminNav } from "@/components/admin/admin-nav"
import { Button } from "@/components/ui/button"
import { requireUser } from "@/lib/admin/session"
import { canProvisionCompanies } from "@/lib/env"

export const instant = false

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser()
  const { data: companyName } = await supabase.rpc("current_company_name")

  return (
    <div className="min-h-full bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div>
            <p className="text-sm font-medium">{companyName ?? "NEX-ART"}</p>
            <p className="text-xs text-muted-foreground">{user.email}</p>
          </div>
          <form action={logout}>
            <Button type="submit" variant="outline" size="sm">
              Salir
            </Button>
          </form>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[180px_1fr]">
        <AdminNav canManageCompanies={canProvisionCompanies(user.id)} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  )
}
