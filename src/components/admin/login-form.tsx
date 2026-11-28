"use client"

import { useActionState } from "react"
import { login } from "@/app/admin/actions/auth"
import { Field } from "@/components/admin/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [state, action, pending] = useActionState(login, null)

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={nextPath} />
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required />
      </Field>
      <Field label="Contraseña" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      {state?.ok === false ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" className="h-9" disabled={pending}>
        {pending ? "Ingresando…" : "Ingresar"}
      </Button>
      <p className="text-xs text-muted-foreground">
        El registro público está desactivado. Si no tenés usuario, pedile el alta a quien administra el proyecto.
      </p>
    </form>
  )
}
