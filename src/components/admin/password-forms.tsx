"use client"

import { useActionState } from "react"
import { sendPasswordRecovery, setAdminPassword } from "@/app/admin/actions/auth"
import { Field } from "@/components/admin/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function RecoveryForm() {
  const [state, action, pending] = useActionState(sendPasswordRecovery, null)

  if (state?.ok) {
    return (
      <p role="status" className="text-sm">
        Si ese correo tiene una cuenta, vas a recibir un enlace para elegir una contraseña.
        Revisá también el correo no deseado.
      </p>
    )
  }

  return (
    <form action={action} className="grid gap-4">
      <Field label="Correo electrónico" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" maxLength={254} required />
      </Field>
      {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Enviando…" : "Enviar enlace"}</Button>
    </form>
  )
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(setAdminPassword, null)

  return (
    <form action={action} className="grid gap-4">
      <Field label="Nueva contraseña" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required />
      </Field>
      <Field label="Repetí la contraseña" htmlFor="repeat_password">
        <Input id="repeat_password" name="repeat_password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required />
      </Field>
      {state?.ok === false && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar contraseña"}</Button>
    </form>
  )
}
