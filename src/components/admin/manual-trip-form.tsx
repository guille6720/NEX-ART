"use client"

import { startTransition, useActionState, useState } from "react"
import Link from "next/link"
import { createTrip } from "@/app/admin/actions/trips"
import { parseTripText, type TripTextFields } from "@/lib/admin/parse-trip-text"
import { Field, controlClassName } from "@/components/admin/field"
import { TripShareButtons } from "@/components/admin/trip-share-buttons"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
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

export function ManualTripForm({ hasArts }: { hasArts: boolean }) {
  const [text, setText] = useState("")
  const [fields, setFields] = useState<TripTextFields>({})
  const [autofillMessage, setAutofillMessage] = useState("")
  const [modality, setModality] = useState<ManualTripModality>("solo_ida")
  const [state, action, pending] = useActionState(async (
    previous: Awaited<ReturnType<typeof createTrip>>,
    formData: FormData,
  ) => {
    const result = await createTrip(previous, formData)
    if (result?.ok) {
      setText("")
      setFields({})
      setAutofillMessage("")
      setModality("solo_ida")
    }
    return result
  }, null)
  const errors = state?.ok === false ? state.fieldErrors : undefined
  const created = state?.ok ? state.data : []
  const needsReturn = needsScheduledReturn(modality)
  const needsIntermediate = modality === "viaje_intermedio"

  function inputProps(field: Exclude<keyof TripTextFields, "include_item">) {
    return {
      id: field, name: field, value: fields[field] ?? "",
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
        const value = event.target.value
        setFields((previous) => ({ ...previous, [field]: value }))
      },
    }
  }

  function fillFromText(value: string) {
    const { fields: found, modality: suggestedModality, multiplePatients } = parseTripText(value)
    if (multiplePatients) {
      setAutofillMessage("Hay datos de más de un paciente. Pegá un viaje por vez.")
      return
    }
    const entries = Object.entries(found).filter(([, field]) => field !== undefined)
    if (entries.length) setFields((previous) => ({ ...previous, ...Object.fromEntries(entries) }))
    if (suggestedModality) setModality(suggestedModality)
    setAutofillMessage(entries.length || suggestedModality
      ? "Revisá los datos autocompletados antes de crear el traslado."
      : "No pude reconocer los datos. Podés completar los campos de abajo.")
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        formData.set("trip_modality", modality)
        formData.set("include_item", fields.include_item ?? "0")
        startTransition(() => action(formData))
      }}
    >
      {!hasArts ? (
        <p className="text-sm text-muted-foreground">
          Primero cargá una ART en <Link className="underline" href="/admin/arts">ARTs</Link>.
        </p>
      ) : null}

      <Field label="Datos del traslado" htmlFor="trip_text" error={errors?.trip_text}>
        <Textarea
          id="trip_text"
          name="trip_text"
          value={text}
          maxLength={12000}
          rows={5}
          aria-describedby="trip-text-help"
          placeholder="Pegá un mensaje, correo o texto con los datos del paciente y el viaje."
          onChange={(event) => setText(event.target.value)}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text")
            if (!pasted.trim()) return
            event.preventDefault()
            const input = event.currentTarget
            const value = (text.slice(0, input.selectionStart) + pasted + text.slice(input.selectionEnd)).slice(0, 12_000)
            setText(value)
            fillFromText(value)
          }}
        />
        <p id="trip-text-help" className="text-sm text-muted-foreground">
          Si trabajás con varias ART, incluí el nombre en el texto.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" disabled={!text.trim()} onClick={() => fillFromText(text)}>
            Completar datos
          </Button>
          <p role="status" className="text-sm text-muted-foreground">{autofillMessage}</p>
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nº de Orden (opcional)" htmlFor="order_number" error={errors?.order_number}>
          <Input {...inputProps("order_number")} placeholder="Vacío si la ART no lo usa" />
        </Field>
        <Field label="Item en el voucher" htmlFor="include_item" error={errors?.include_item}>
          <select
            id="include_item"
            name="include_item"
            className={controlClassName}
            value={fields.include_item ?? "0"}
            onChange={(event) => {
              const includeItem = event.target.value === "1" ? "1" : undefined
              setFields((previous) => ({ ...previous, include_item: includeItem }))
            }}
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
          <Input {...inputProps("claim_number")} placeholder="Vacío si la ART no lo usa" />
        </Field>
        <Field
          label={modality === "solo_retorno" ? "Fecha traslado / Hora retorno" : "Fecha traslado / Hora ida"}
          htmlFor="scheduled_local"
          error={errors?.scheduled_local}
        >
          <Input {...inputProps("scheduled_local")} type="datetime-local" required />
        </Field>

        {needsReturn ? (
          <Field label="Hora retorno" htmlFor="return_local" error={errors?.return_local}>
            <Input {...inputProps("return_local")} type="datetime-local" required />
          </Field>
        ) : (
          <input type="hidden" name="return_local" value="" />
        )}

        <Field label="Apellido y Nombre" htmlFor="patient_name" error={errors?.patient_name}>
          <Input {...inputProps("patient_name")} required />
        </Field>
        <Field label="DNI/CUIL/CUIT" htmlFor="patient_dni" error={errors?.patient_dni}>
          <Input {...inputProps("patient_dni")} inputMode="numeric" required />
        </Field>

        <Field
          label="Origen del viaje (calle/localidad)"
          htmlFor="origin_address"
          error={errors?.origin_address}
        >
          <Input {...inputProps("origin_address")} required />
        </Field>
        <Field
          label="Destino del viaje (calle/localidad)"
          htmlFor="destination_address"
          error={errors?.destination_address}
        >
          <Input {...inputProps("destination_address")} required />
        </Field>

        {needsIntermediate ? (
          <Field
            label="Parada intermedia (calle/localidad)"
            htmlFor="intermediate_address"
            error={errors?.intermediate_address}
          >
            <Input {...inputProps("intermediate_address")} required />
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
        <Button type="submit" disabled={pending || !hasArts}>
          {pending ? "Guardando…" : "Crear traslado"}
        </Button>
      </div>
    </form>
  )
}
