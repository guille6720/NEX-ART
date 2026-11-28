"use client"

import { useTransition } from "react"
import { toast } from "sonner"
import { assignDriver } from "@/app/admin/actions/trips"
import { controlClassName } from "@/components/admin/field"
import type { TripStatus } from "@/types/database"

export function AssignDriverSelect({
  tripId,
  driverId,
  status,
  drivers,
}: {
  tripId: string
  driverId: string | null
  status: TripStatus
  drivers: { id: string; name: string; active: boolean }[]
}) {
  const [pending, startTransition] = useTransition()
  const locked = status === "firmado" || status === "cancelado"
  const options = drivers.filter((driver) => driver.active || driver.id === driverId)

  return (
    <select
      className={controlClassName}
      defaultValue={driverId ?? ""}
      disabled={locked || pending}
      aria-label="Chofer asignado"
      onChange={(event) => {
        const nextDriver = event.target.value || null
        startTransition(async () => {
          const result = await assignDriver(tripId, nextDriver)
          if (!result.ok) {
            toast.error(result.error)
            event.target.value = driverId ?? ""
            return
          }
          toast.success(nextDriver ? "Traslado asignado" : "Traslado marcado como pendiente")
        })
      }}
    >
      <option value="">Sin chofer</option>
      {options.map((driver) => (
        <option key={driver.id} value={driver.id}>
          {driver.active ? driver.name : `${driver.name} (inactivo)`}
        </option>
      ))}
    </select>
  )
}
