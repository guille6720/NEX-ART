"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { createTrip } from "@/app/admin/actions/trips"
import { Field, controlClassName } from "@/components/admin/field"
import { TripShareButtons } from "@/components/admin/trip-share-buttons"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  MANUAL_TRIP_MODALITIES,
  TRIP_MODALITY_LABELS,
  needsScheduledReturn,
  type ManualTripModality,
} from "@/lib/constants"

const modalityNotes: Record<ManualTripModality, string> = {
  solo_ida: "Se completa el voucher de ida.",
  retorno_propio: "Se genera un enlace y un comprobante para la ida. La hora de retorno queda vacía.",
  solo_retorno: "Ingresá el recorrido del regreso. Se genera un enlace y un comprobante para ese tramo.",
  ida_retorno: "Una firma se usa para los dos tramos. Se completan dos ejemplares.",
  ida_retorno_separado: "Se crean dos traslados con enlaces y firmas independientes. El recorrido del retorno se invierte automáticamente.",
  viaje_intermedio: "Se completan los ejemplares de ida, tramo intermedio y retorno.",
}

export function ManualTripForm({
  arts,
  drivers,
}: {
  arts: { id: string; name: string }[]
  drivers: { id: string; name: string }[]
}) {
  const [state, action, pending] = useActionState(createTrip, null)
  const [modality, setModality] = useState<ManualTripModality>("solo_ida")
  const errors = state?.ok === false ? state.fieldErrors : undefined
  const created = state?.ok ? state.data : []
  const needsReturn = needsScheduledReturn(modality)
  const needsIntermediate = modality === "viaje_intermedio"

  return (
    <form action={action} className="grid gap-4">
      {arts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Primero cargá una ART en <Link className="underline" href="/admin/arts">ARTs</Link>.
        </p>
      ) : null}

      <div className="rounded-xl border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
        Campos del voucher: orden y siniestro son opcionales; Item solo si la ART lo usa.
        El tipo de viaje define cuántos ejemplares se completan.
      </div>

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

        <Field label="Nº de Orden (opcional)" htmlFor="order_number" error={errors?.order_number}>
          <Input id="order_number" name="order_number" placeholder="Vacío si la ART no lo usa" />
        </Field>
        <Field label="Item en el voucher" htmlFor="include_item" error={errors?.include_item}>
          <select
            id="include_item"
            name="include_item"
            className={controlClassName}
            defaultValue="0"
          >
            <option value="0">No incluir (la ART no usa Item)</option>
            <option value="1">Completar Item automático (1, 2, 3)</option>
          </select>
        </Field>
        <Field label="Tipo de viaje" htmlFor="trip_modality" error={errors?.trip_modality}>
          <select
            id="trip_modality"
            name="trip_modality"
            className={controlClassName}
            required
            value={modality}
            onChange={(event) => setModality(event.target.value as ManualTripModality)}
          >
            {MANUAL_TRIP_MODALITIES.map((value) => (
              <option key={value} value={value}>
                {value === "ida_retorno_separado"
                  ? "Ida y retorno con firmas separadas"
                  : TRIP_MODALITY_LABELS[value]}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Nº de Siniestro (opcional)" htmlFor="claim_number" error={errors?.claim_number}>
          <Input id="claim_number" name="claim_number" placeholder="Vacío si la ART no lo usa" />
        </Field>
        <Field
          label={modality === "solo_retorno" ? "Fecha traslado / Hora retorno" : "Fecha traslado / Hora ida"}
          htmlFor="scheduled_local"
          error={errors?.scheduled_local}
        >
          <Input id="scheduled_local" name="scheduled_local" type="datetime-local" required />
        </Field>

        {needsReturn ? (
          <Field label="Hora retorno" htmlFor="return_local" error={errors?.return_local}>
            <Input id="return_local" name="return_local" type="datetime-local" required />
          </Field>
        ) : (
          <input type="hidden" name="return_local" value="" />
        )}

        <Field label="Apellido y Nombre" htmlFor="patient_name" error={errors?.patient_name}>
          <Input id="patient_name" name="patient_name" required />
        </Field>
        <Field label="DNI/CUIL/CUIT" htmlFor="patient_dni" error={errors?.patient_dni}>
          <Input id="patient_dni" name="patient_dni" inputMode="numeric" required />
        </Field>

        <Field
          label="Origen del viaje (calle/localidad)"
          htmlFor="origin_address"
          error={errors?.origin_address}
        >
          <Input id="origin_address" name="origin_address" required />
        </Field>
        <Field
          label="Destino del viaje (calle/localidad)"
          htmlFor="destination_address"
          error={errors?.destination_address}
        >
          <Input id="destination_address" name="destination_address" required />
        </Field>

        {needsIntermediate ? (
          <Field
            label="Parada intermedia (calle/localidad)"
            htmlFor="intermediate_address"
            error={errors?.intermediate_address}
          >
            <Input id="intermediate_address" name="intermediate_address" required />
          </Field>
        ) : (
          <input type="hidden" name="intermediate_address" value="" />
        )}
      </div>

      <p className="text-sm text-muted-foreground">{modalityNotes[modality]}</p>

      {state?.ok === false ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {created.map((trip) => (
        <div key={trip.token} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3 py-2">
          <p className="text-sm">
            {TRIP_MODALITY_LABELS[trip.trip_modality]} · <span className="font-medium">{trip.patient_name}</span>
            {trip.claim_number ? ` · Siniestro ${trip.claim_number}` : ""}
          </p>
          <TripShareButtons token={trip.token} patientName={trip.patient_name} />
        </div>
      ))}
      <div>
        <Button type="submit" disabled={pending || arts.length === 0}>
          {pending ? "Guardando…" : "Crear traslado"}
        </Button>
      </div>
    </form>
  )
}
