"use client"

import { useActionState } from "react"
import { inviteCompanyAdmin } from "@/app/admin/actions/companies"
import { Field } from "@/components/admin/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function CompanyInviteForm() {
  const [state, action, pending] = useActionState(inviteCompanyAdmin, null)

  return (
    <form action={action} className="grid gap-4 rounded-lg border bg-background p-4">
      <Field label="Nombre de la empresa" htmlFor="company">
        <Input id="company" name="company" maxLength={120} autoComplete="organization" required />
      </Field>
      <Field label="Correo del administrador" htmlFor="email">
        <Input id="email" name="email" type="email" maxLength={254} autoComplete="off" required />
      </Field>
      {state?.ok && <p role="status" className="text-sm">Invitación enviada.</p>}
      {state?.ok === false && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Enviando…" : "Invitar administrador"}
      </Button>
    </form>
  )
}
