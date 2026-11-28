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

function toLocalInput(iso: string | null | undefined) {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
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
    parts.find((part) => part.type === type)?.value
  return `${read("year")}-${read("month")}-${read("day")}T${read("hour")}:${read("minute")}`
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
          <TripShareButtons token={token} patientName={patientName || "paciente"} />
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
          <Field label="Fecha y hora" htmlFor={`date-${intake.id}`}>
            <Input
              id={`date-${intake.id}`}
              name="scheduled_local"
              type="datetime-local"
              defaultValue={toLocalInput(
                typeof fields.scheduled_at === "string" ? fields.scheduled_at : null,
              )}
              required
            />
          </Field>
          <Field label="Paciente" htmlFor={`patient-${intake.id}`}>
            <Input
              id={`patient-${intake.id}`}
              name="patient_name"
              defaultValue={String(fields.patient_name ?? "")}
              onChange={(event) => setPatientName(event.target.value)}
              required
            />
          </Field>
          <Field label="DNI" htmlFor={`dni-${intake.id}`}>
            <Input
              id={`dni-${intake.id}`}
              name="patient_dni"
              defaultValue={String(fields.patient_dni ?? "")}
              required
            />
          </Field>
          <Field label="Siniestro" htmlFor={`claim-${intake.id}`}>
            <Input
              id={`claim-${intake.id}`}
              name="claim_number"
              defaultValue={String(fields.claim_number ?? "")}
              required
            />
          </Field>
          <div />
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
