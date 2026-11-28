"use client"

import { useActionState } from "react"
import Link from "next/link"
import { createTrip, type CreatedTripLink } from "@/app/admin/actions/trips"
import { Field, controlClassName } from "@/components/admin/field"
import { TripShareButtons } from "@/components/admin/trip-share-buttons"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function ManualTripForm({
  arts,
  drivers,
}: {
  arts: { id: string; name: string }[]
  drivers: { id: string; name: string }[]
}) {
  const [state, action, pending] = useActionState(createTrip, null)
  const errors = state?.ok === false ? state.fieldErrors : undefined
  const created: CreatedTripLink | undefined = state?.ok ? state.data : undefined

  return (
    <form action={action} className="grid gap-4">
      {arts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Primero cargá una ART en <Link className="underline" href="/admin/arts">ARTs</Link>.
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ART" htmlFor="art_id" error={errors?.art_id}>
          <select id="art_id" name="art_id" className={controlClassName} required defaultValue="">
            <option value="" disabled>
              Elegí una ART
            </option>
            {arts.map((art) => (
              <option key={art.id} value={art.id}>
                {art.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Chofer" htmlFor="driver_id">
          <select id="driver_id" name="driver_id" className={controlClassName} defaultValue="">
            <option value="">Sin asignar</option>
            {drivers.map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driver.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Paciente" htmlFor="patient_name" error={errors?.patient_name}>
          <Input id="patient_name" name="patient_name" required />
        </Field>
        <Field label="DNI" htmlFor="patient_dni" error={errors?.patient_dni}>
          <Input id="patient_dni" name="patient_dni" inputMode="numeric" required />
        </Field>
        <Field label="N° de siniestro" htmlFor="claim_number" error={errors?.claim_number}>
          <Input id="claim_number" name="claim_number" required />
        </Field>
        <Field label="Fecha y hora" htmlFor="scheduled_local" error={errors?.scheduled_local}>
          <Input id="scheduled_local" name="scheduled_local" type="datetime-local" required />
        </Field>
        <Field label="Origen" htmlFor="origin_address" error={errors?.origin_address}>
          <Input id="origin_address" name="origin_address" required />
        </Field>
        <Field label="Destino" htmlFor="destination_address" error={errors?.destination_address}>
          <Input id="destination_address" name="destination_address" required />
        </Field>
      </div>
      {state?.ok === false ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {created ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3 py-2">
          <p className="text-sm">
            Traslado de <span className="font-medium">{created.patient_name}</span> creado. Siniestro{" "}
            {created.claim_number}.
          </p>
          <TripShareButtons token={created.token} patientName={created.patient_name} />
        </div>
      ) : null}
      <div>
        <Button type="submit" disabled={pending || arts.length === 0}>
          {pending ? "Guardando…" : "Crear traslado"}
        </Button>
      </div>
    </form>
  )
}
