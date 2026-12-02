"use client"

import { useActionState } from "react"
import { confirmReceipt } from "@/app/chofer/actions/receipt"
import { Button } from "@/components/ui/button"
import { formatArgentina } from "@/lib/datetime"

export function ConfirmReceipt({ driverAccess, tripAccess, revision, receivedAt, surface = "trip" }: {
  driverAccess: string
  tripAccess: string
  revision: number
  receivedAt: string | null
  surface?: "list" | "trip"
}) {
  const [state, action, pending] = useActionState(confirmReceipt.bind(null, driverAccess, tripAccess, revision, surface), null)

  if (receivedAt) {
    return <p className="text-sm font-medium text-emerald-800">Recepción confirmada · {formatArgentina(receivedAt, true)}</p>
  }

  return (
    <form action={action} className="grid justify-items-start gap-2">
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "Confirmando…" : "Confirmar recepción"}</Button>
      {state?.ok === false ? <p role="alert" className="text-sm text-red-700">{state.error}</p> : null}
    </form>
  )
}
