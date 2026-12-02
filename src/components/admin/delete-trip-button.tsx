"use client"

import { useActionState } from "react"
import { deleteTrip } from "@/app/admin/actions/trips"
import { Button } from "@/components/ui/button"

export function DeleteTripButton({ tripId, patientName }: { tripId: string; patientName: string }) {
  const [state, action, pending] = useActionState(deleteTrip.bind(null, tripId), null)

  return (
    <form action={action} onSubmit={(event) => {
      if (!window.confirm(`¿Eliminar definitivamente el traslado de ${patientName}? Su enlace dejará de funcionar.`)) {
        event.preventDefault()
      }
    }}>
      <Button type="submit" size="sm" variant="outline" disabled={pending} className="text-destructive">
        {pending ? "Eliminando…" : "Eliminar"}
      </Button>
      {state?.ok === false && <p role="alert" className="mt-1 text-xs text-destructive">{state.error}</p>}
    </form>
  )
}
