import { notFound } from "next/navigation"
import { CompanyInviteForm } from "@/components/admin/company-invite-form"
import { requireUser } from "@/lib/admin/session"
import { canProvisionCompanies } from "@/lib/env"

export const metadata = { title: "Empresas · NEX-ART" }

export default async function CompaniesPage() {
  const { user } = await requireUser()
  if (!canProvisionCompanies(user.id)) notFound()

  return (
    <section className="max-w-lg space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Invitar a una empresa</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Creá el espacio de un cliente y enviá el acceso a su administrador por correo.
        </p>
      </div>
      <CompanyInviteForm />
    </section>
  )
}
