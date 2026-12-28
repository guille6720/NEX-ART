"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import {
  createTripFromEmailIntake,
  dismissEmailIntake,
} from "@/app/admin/actions/email"
import { Field, controlClassName } from "@/components/admin/field"
import { TripShareButtons } from "@/components/admin/trip-share-buttons"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { formatArgentina } from "@/lib/datetime"
import type { EmailIntake } from "@/types/database"

function toLocalParts(iso: string | null | undefined) {
  if (!iso) return { date: "", time: "" }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return { date: "", time: "" }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""
  const day = `${read("year")}-${read("month")}-${read("day")}`
  const clock = `${read("hour")}:${read("minute")}`
  return { date: day, time: clock === "00:00" ? "" : clock }
}

function EmailScheduledFields({
  intakeId,
  defaultIso,
}: {
  intakeId: string
  defaultIso: string | null
}) {
  const initial = toLocalParts(defaultIso)
  const [day, setDay] = useState(initial.date)
  const [clock, setClock] = useState(initial.time)
  const scheduledLocal = day ? (clock ? `${day}T${clock}` : `${day}T00:00`) : ""

  return (
    <>
      <Field label="Fecha traslado" htmlFor={`date-${intakeId}`}>
        <Input
          id={`date-${intakeId}`}
          type="date"
          value={day}
          onChange={(event) => setDay(event.target.value)}
          required
        />
      </Field>
      <Field label="Hora (opcional)" htmlFor={`time-${intakeId}`}>
        <Input
          id={`time-${intakeId}`}
          type="time"
          value={clock}
          onChange={(event) => setClock(event.target.value)}
        />
      </Field>
      <input type="hidden" name="scheduled_local" value={scheduledLocal} />
    </>
  )
}

export function EmailIntakeCard({
  intake,
  arts,
}: {
  intake: EmailIntake & { art_name?: string | null; trip_token?: string | null }
  arts: { id: string; name: string }[]
}) {
  const fields = intake.parsed_fields ?? {}
  const [pending, startTransition] = useTransition()
  const [pendingLocal, setPendingLocal] = useState(false)
  const [token, setToken] = useState(intake.trip_token ?? "")
  const [patientName, setPatientName] = useState(String(fields.patient_name ?? ""))
  const [scheduledAt, setScheduledAt] = useState(
    typeof fields.scheduled_at === "string" ? fields.scheduled_at : null,
  )
  const busy = pending || pendingLocal

  function dismiss() {
    startTransition(async () => {
      const result = await dismissEmailIntake(intake.id)
      if (!result.ok) toast.error(result.error)
      else toast.success("Correo marcado como ignorado")
    })
  }

  async function createTrip(formData: FormData) {
    setPendingLocal(true)
    try {
      const result = await createTripFromEmailIntake(intake.id, formData)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setToken(result.data.token)
      setScheduledAt(result.data.scheduled_at)
      toast.success("Traslado creado desde el correo")
    } finally {
      setPendingLocal(false)
    }
  }

  const canReview = intake.status === "revision" || intake.status === "error"

  return (
    <article className="grid gap-4 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={intake.status === "procesado" ? "secondary" : "outline"}>
              {intake.status}
            </Badge>
            <p className="text-sm font-medium">{intake.subject || "(sin asunto)"}</p>
          </div>
          <p className="text-xs text-muted-foreground">
            {intake.from_name ? `${intake.from_name} · ` : ""}
            {intake.from_email || "remitente desconocido"}
            {intake.created_at ? ` · ${formatArgentina(intake.created_at)}` : null}
          </p>
        </div>
        {token ? (
          <TripShareButtons
            token={token}
            patientName={patientName || "paciente"}
            scheduledAt={scheduledAt}
          />
        ) : null}
      </div>

      {intake.issues.length > 0 ? (
        <ul className="grid gap-1 text-sm text-amber-900">
          {intake.issues.map((issue) => (
            <li key={issue}>• {issue}</li>
          ))}
        </ul>
      ) : null}

      {canReview ? (
        <form action={createTrip} className="grid gap-3 sm:grid-cols-2">
          <Field label="ART" htmlFor={`art-${intake.id}`}>
            <select
              id={`art-${intake.id}`}
              name="art_id"
              className={controlClassName}
              defaultValue={intake.art_id ?? ""}
              required
            >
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
          <EmailScheduledFields
            intakeId={intake.id}
            defaultIso={
              typeof fields.scheduled_at === "string" ? fields.scheduled_at : null
            }
          />
          <Field label="Paciente" htmlFor={`patient-${intake.id}`}>
            <Input
              id={`patient-${intake.id}`}
              name="patient_name"
              defaultValue={String(fields.patient_name ?? "")}
              onChange={(event) => setPatientName(event.target.value)}
              required
            />
          </Field>
          <Field label="DNI (opcional)" htmlFor={`dni-${intake.id}`}>
            <Input
              id={`dni-${intake.id}`}
              name="patient_dni"
              defaultValue={String(fields.patient_dni ?? "")}
              placeholder="Se puede completar en el enlace"
            />
          </Field>
          <Field label="Teléfono del paciente (opcional)" htmlFor={`patient-phone-${intake.id}`}>
            <Input
              id={`patient-phone-${intake.id}`}
              name="patient_phone"
              type="tel"
              maxLength={40}
              defaultValue={String(fields.patient_phone ?? "")}
              placeholder="Lo ve el chofer, no sale en el voucher"
            />
          </Field>
          <Field label="Siniestro (opcional)" htmlFor={`claim-${intake.id}`}>
            <Input
              id={`claim-${intake.id}`}
              name="claim_number"
              defaultValue={String(fields.claim_number ?? "")}
            />
          </Field>
          <Field label="Nº de Orden (opcional)" htmlFor={`order-${intake.id}`}>
            <Input
              id={`order-${intake.id}`}
              name="order_number"
              defaultValue=""
              placeholder="Vacío si la ART no lo usa"
            />
          </Field>
          <Field label="Item en el voucher" htmlFor={`item-${intake.id}`}>
            <select
              id={`item-${intake.id}`}
              name="include_item"
              className={controlClassName}
              defaultValue="0"
            >
              <option value="0">No incluir</option>
              <option value="1">Automático (1, 2, 3)</option>
            </select>
          </Field>
          <Field label="Tipo de viaje" htmlFor={`modality-${intake.id}`}>
            <select
              id={`modality-${intake.id}`}
              name="trip_modality"
              className={controlClassName}
              defaultValue="solo_ida"
              required
            >
              <option value="solo_ida">Solo ida (1 voucher)</option>
              <option value="ida_retorno">Ida y retorno (2 firmas, 2 vouchers)</option>
              <option value="viaje_intermedio">Viaje intermedio (3 firmas, 3 vouchers)</option>
            </select>
          </Field>
          <Field label="Retorno (si aplica)" htmlFor={`return-${intake.id}`}>
            <Input id={`return-${intake.id}`} name="return_local" type="datetime-local" />
          </Field>
          <Field label="Origen" htmlFor={`origin-${intake.id}`}>
            <Input
              id={`origin-${intake.id}`}
              name="origin_address"
              defaultValue={String(fields.origin_address ?? "")}
              required
            />
          </Field>
          <Field label="Destino" htmlFor={`destination-${intake.id}`}>
            <Input
              id={`destination-${intake.id}`}
              name="destination_address"
              defaultValue={String(fields.destination_address ?? "")}
              required
            />
          </Field>
          <Field label="Intermedio (si aplica)" htmlFor={`mid-${intake.id}`}>
            <Input id={`mid-${intake.id}`} name="intermediate_address" />
          </Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Guardando…" : "Crear traslado"}
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={dismiss}>
              Ignorar
            </Button>
          </div>
        </form>
      ) : null}

      <details className="rounded-lg border bg-muted/30 p-3">
        <summary className="cursor-pointer text-sm font-medium">Cuerpo del correo</summary>
        <Textarea
          readOnly
          value={intake.body_text ?? ""}
          className="mt-3 min-h-40 font-mono text-xs"
        />
      </details>
    </article>
  )
}
