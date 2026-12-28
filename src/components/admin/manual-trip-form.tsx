"use client"

import { startTransition, useActionState, useState } from "react"
import Link from "next/link"
import { createTrip, updateTrip } from "@/app/admin/actions/trips"
import { parseTripText, type TripTextFields } from "@/lib/admin/parse-trip-text"
import { Field, controlClassName } from "@/components/admin/field"
import { TripShareButtons } from "@/components/admin/trip-share-buttons"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  TRIP_MODALITY_LABELS,
  needsScheduledReturn,
  type ManualTripModality,
} from "@/lib/constants"
import type { TripModality } from "@/types/database"

const modalityNotes: Record<ManualTripModality, string> = {
  solo_ida: "Se completa el voucher de ida.",
  retorno_propio: "Se genera un enlace y un comprobante para la ida. La hora de retorno queda vacía.",
  solo_retorno: "Ingresá el recorrido del regreso. Se genera un enlace y un comprobante para ese tramo.",
  ida_retorno:
    "Un solo enlace para el chofer con dos firmas: Ida y Retorno. Se completan dos ejemplares del voucher.",
  ida_retorno_separado:
    "Se crean dos traslados con enlaces y firmas independientes. El recorrido del retorno se invierte automáticamente.",
  viaje_intermedio: 
    "Un solo enlace para el chofer con tres firmas: Ida, Intermedio y Retorno. Se completan los tres ejemplares del voucher.",
}

const modalityOptions: { value: ManualTripModality; title: string; detail: string }[] = [
  { value: "solo_ida", title: "Solo ida", detail: "1 firma, 1 voucher" },
  { value: "ida_retorno", title: "Ida y retorno", detail: "2 firmas y 2 vouchers en un enlace" },
  { value: "viaje_intermedio", title: "Con viaje intermedio", detail: "3 firmas y 3 vouchers en un enlace" },
  { value: "solo_retorno", title: "Solo retorno", detail: "1 firma, 1 voucher" },
  { value: "retorno_propio", title: "Ida y regreso por sus medios", detail: "Solo firma la ida" },
  { value: "ida_retorno_separado", title: "Ida y retorno por separado", detail: "Dos enlaces, uno por tramo" },
]

export function ManualTripForm({
  arts,
  drivers,
  initial,
}: {
  arts: { id: string; name: string }[]
  drivers: { id: string; name: string; phone: string | null; access_token?: string }[]
  initial?: {
    id: string
    revision: number
    artId: string
    driverId: string | null
    modality: TripModality
    fields: Omit<TripTextFields, "include_item"> & { include_item?: "0" | "1" }
  }
}) {
  const hasArts = arts.length > 0
  const [text, setText] = useState("")
  const [fields, setFields] = useState<Omit<TripTextFields, "include_item"> & {
    include_item?: "0" | "1"
  }>(initial?.fields ?? {})
  const [autofillMessage, setAutofillMessage] = useState("")
  const [modality, setModality] = useState<ManualTripModality>(initial?.modality ?? "solo_ida")
  const [artId, setArtId] = useState(initial?.artId ?? arts[0]?.id ?? "")
  const [driverId, setDriverId] = useState(initial?.driverId ?? "")
  const [createdState, createAction, creating] = useActionState(async (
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
  const [editedState, editAction, editing] = useActionState(
    updateTrip.bind(null, initial?.id ?? "", initial?.revision ?? 0),
    null,
  )
  const state = initial ? editedState : createdState
  const pending = initial ? editing : creating
  const errors = state?.ok === false ? state.fieldErrors : undefined
  const created = state?.ok ? state.data : []
  const needsReturn = needsScheduledReturn(modality)
  const needsIntermediate = modality === "viaje_intermedio"
  const needsDualOrders = modality === "ida_retorno" || modality === "ida_retorno_separado"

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
      ? suggestedModality === "ida_retorno"
        ? "Tomé ida y retorno del mismo día: un enlace con dos firmas. Revisá los datos."
        : suggestedModality === "ida_retorno_separado"
          ? "Tomé ida y vuelta en días distintos: van a salir dos enlaces. Revisá los datos."
          : "Revisá los datos autocompletados antes de crear el traslado."
      : "No pude reconocer los datos. Podés completar los campos de abajo.")
  }

  return (
    <form
      className="grid gap-4 rounded-2xl border bg-card p-4 shadow-sm"
      action={initial ? editAction : undefined}
      onSubmit={(event) => {
        if (initial) return
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        formData.set("trip_modality", modality)
        formData.set("include_item", fields.include_item ?? "0")
        startTransition(() => createAction(formData))
      }}
    >
      {!hasArts ? (
        <p className="text-sm text-muted-foreground">
          Primero cargá una ART en <Link className="underline" href="/admin/arts">ARTs</Link>.
        </p>
      ) : null}

      {!initial ? <Field label="Datos del traslado" htmlFor="trip_text" error={errors?.trip_text}>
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
      </Field> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ART" htmlFor="art_id" error={errors?.art_id}>
          <select
            id="art_id"
            name="art_id"
            className={controlClassName}
            required
            value={artId}
            onChange={(event) => setArtId(event.target.value)}
            disabled={!hasArts}
          >
            {!hasArts ? <option value="">Sin ARTs cargadas</option> : null}
            {arts.map((art) => (
              <option key={art.id} value={art.id}>
                {art.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Chofer (opcional)" htmlFor="driver_id" error={errors?.driver_id}>
          <select
            id="driver_id"
            name="driver_id"
            className={controlClassName}
            value={driverId}
            onChange={(event) => setDriverId(event.target.value)}
          >
            <option value="">Sin asignar (queda pendiente)</option>
            {drivers.map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driver.name}
              </option>
            ))}
          </select>
        </Field>
        <fieldset className="grid gap-2 sm:col-span-2">
          <legend className="mb-2 text-sm font-medium">Tipo de viaje</legend>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {modalityOptions.filter(({ value }) => !initial || value !== "ida_retorno_separado").map(({ value, title, detail }) => (
              <label
                key={value}
                className="flex min-h-12 items-center gap-3 rounded-xl border-2 border-input bg-card px-3 py-2 has-[:checked]:border-primary has-[:checked]:bg-secondary"
              >
                <input
                  type="radio"
                  name="trip_modality"
                  value={value}
                  className="size-5 shrink-0 accent-primary"
                  checked={modality === value}
                  onChange={() => setModality(value)}
                />
                <span className="grid text-sm">
                  <span className="font-medium">{title}</span>
                  <span className="text-xs text-muted-foreground">{detail}</span>
                </span>
              </label>
            ))}
          </div>
          {errors?.trip_modality ? <p className="text-xs text-destructive">{errors.trip_modality}</p> : null}
        </fieldset>
        <Field
          label={needsDualOrders ? "Nº de Orden ida (opcional)" : "Nº de Orden (opcional)"}
          htmlFor="order_number"
          error={errors?.order_number}
        >
          <Input {...inputProps("order_number")} placeholder="Vacío si la ART no lo usa" />
        </Field>
        {needsDualOrders ? (
          <Field
            label="Nº de Orden retorno (opcional)"
            htmlFor="return_order_number"
            error={errors?.return_order_number}
          >
            <Input
              {...inputProps("return_order_number")}
              placeholder="Si la ART usa otro número en el retorno"
            />
          </Field>
        ) : (
          <input type="hidden" name="return_order_number" value="" />
        )}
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

        <Field label="Nº de Siniestro (opcional)" htmlFor="claim_number" error={errors?.claim_number}>
          <Input {...inputProps("claim_number")} placeholder="Vacío si la ART no lo usa" />
        </Field>
        <Field
          label="Fecha traslado"
          htmlFor="scheduled_date"
          error={errors?.scheduled_local}
        >
          <Input
            id="scheduled_date"
            name="scheduled_date"
            type="date"
            required
            value={(fields.scheduled_local ?? "").slice(0, 10)}
            onChange={(event) => {
              const day = event.target.value
              const clock = (fields.scheduled_local ?? "").includes("T")
                ? (fields.scheduled_local ?? "").slice(11, 16)
                : ""
              setFields((previous) => ({
                ...previous,
                scheduled_local: day ? (clock && clock !== "00:00" ? `${day}T${clock}` : `${day}T00:00`) : "",
              }))
            }}
          />
        </Field>
        <Field label="Hora ida (opcional)" htmlFor="departure_time">
          <Input
            id="departure_time"
            name="departure_time"
            type="time"
            value={
              (fields.scheduled_local ?? "").includes("T") &&
              !(fields.scheduled_local ?? "").endsWith("T00:00")
                ? (fields.scheduled_local ?? "").slice(11, 16)
                : ""
            }
            onChange={(event) => {
              const clock = event.target.value
              const day = (fields.scheduled_local ?? "").slice(0, 10)
              if (!day) {
                setFields((previous) => ({ ...previous, scheduled_local: "" }))
                return
              }
              setFields((previous) => ({
                ...previous,
                scheduled_local: clock ? `${day}T${clock}` : `${day}T00:00`,
              }))
            }}
          />
        </Field>
        <input type="hidden" name="scheduled_local" value={fields.scheduled_local ?? ""} />

        {needsReturn ? (
          <>
            <Field
              label={
                modality === "ida_retorno_separado"
                  ? "Fecha retorno"
                  : "Fecha retorno (opcional)"
              }
              htmlFor="return_date"
              error={errors?.return_local}
            >
              <Input
                id="return_date"
                name="return_date"
                type="date"
                required={modality === "ida_retorno_separado"}
                value={(fields.return_local ?? "").slice(0, 10)}
                onChange={(event) => {
                  const day = event.target.value
                  const clock = (fields.return_local ?? "").includes("T")
                    ? (fields.return_local ?? "").slice(11, 16)
                    : ""
                  setFields((previous) => ({
                    ...previous,
                    return_local: day
                      ? clock && clock !== "00:00"
                        ? `${day}T${clock}`
                        : `${day}T00:00`
                      : "",
                  }))
                }}
              />
            </Field>
            <Field label="Hora retorno (opcional)" htmlFor="return_time">
              <Input
                id="return_time"
                name="return_time"
                type="time"
                value={
                  (fields.return_local ?? "").includes("T") &&
                  !(fields.return_local ?? "").endsWith("T00:00")
                    ? (fields.return_local ?? "").slice(11, 16)
                    : ""
                }
                onChange={(event) => {
                  const clock = event.target.value
                  const day = (fields.return_local ?? "").slice(0, 10)
                  if (!day) {
                    setFields((previous) => ({ ...previous, return_local: "" }))
                    return
                  }
                  setFields((previous) => ({
                    ...previous,
                    return_local: clock ? `${day}T${clock}` : `${day}T00:00`,
                  }))
                }}
              />
            </Field>
            <input type="hidden" name="return_local" value={fields.return_local ?? ""} />
          </>
        ) : (
          <input type="hidden" name="return_local" value="" />
        )}

        <Field label="Apellido y Nombre" htmlFor="patient_name" error={errors?.patient_name}>
          <Input {...inputProps("patient_name")} required />
        </Field>
        <Field label="DNI/CUIL/CUIT (opcional)" htmlFor="patient_dni" error={errors?.patient_dni}>
          <Input
            {...inputProps("patient_dni")}
            inputMode="numeric"
            placeholder="Se puede completar o corregir en el enlace"
          />
        </Field>
        <Field label="Teléfono del paciente (opcional)" htmlFor="patient_phone" error={errors?.patient_phone}>
          <Input
            {...inputProps("patient_phone")}
            type="tel"
            maxLength={40}
            placeholder="Con característica, ej. 11 5555-1234"
            aria-describedby="patient-phone-help"
          />
          <p id="patient-phone-help" className="text-xs text-muted-foreground">
            Lo ve el chofer para coordinar el horario. No sale en el voucher.
          </p>
        </Field>

        <Field
          label="Origen del viaje (calle/localidad)"
          htmlFor="origin_address"
          error={errors?.origin_address}
        >
          <Input {...inputProps("origin_address")} required />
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
        <Field
          label="Destino del viaje (calle/localidad)"
          htmlFor="destination_address"
          error={errors?.destination_address}
        >
          <Input {...inputProps("destination_address")} required />
        </Field>
      </div>

      <p className="text-sm text-muted-foreground">{modalityNotes[modality]}</p>

      {state?.ok === false ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {created.map((trip) => (
        <div key={trip.token} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3 py-2">
          <p className="text-sm">
            {TRIP_MODALITY_LABELS[trip.trip_modality]} · <span className="font-medium">{trip.patient_name}</span>
            {trip.claim_number ? ` · Siniestro ${trip.claim_number}` : ""}
          </p>
          <TripShareButtons
            token={trip.token}
            patientName={trip.patient_name}
            scheduledAt={trip.scheduled_at}
            phone={drivers.find((driver) => driver.id === trip.driver_id)?.phone}
            driverAccess={drivers.find((driver) => driver.id === trip.driver_id)?.access_token}
          />
        </div>
      ))}
      <div>
        <Button type="submit" disabled={pending || !hasArts}>
          {pending ? "Guardando…" : initial ? "Guardar cambios" : "Crear traslado"}
        </Button>
      </div>
    </form>
  )
}
