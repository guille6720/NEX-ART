import Link from "next/link"
import { EmailIntakeCard } from "@/components/admin/email-intake-card"
import { Field, controlClassName } from "@/components/admin/field"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  EMAIL_PAGE_SIZE,
  emailFilterQuery,
  parseEmailFilters,
} from "@/lib/admin/email-filters"
import { requireUser } from "@/lib/admin/session"
import { EMAIL_INTAKE_STATUSES } from "@/lib/email/schema"
import { cn } from "cn"
import type { EmailIntake } from "@/types/database"

export const metadata = {
  title: "Emails · Traslados ART",
}

const STATUS_LABELS: Record<(typeof EMAIL_INTAKE_STATUSES)[number], string> = {
  procesado: "Procesado",
  revision: "Revisión",
  ignorado: "Ignorado",
  error: "Error",
}

export default async function EmailInboxPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const filters = parseEmailFilters(await searchParams)
  const { supabase } = await requireUser()
  const fromIndex = (filters.page - 1) * EMAIL_PAGE_SIZE

  let listQuery = supabase
    .from("email_intakes")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })

  if (filters.status) {
    listQuery = listQuery.eq("status", filters.status)
  }

  const [{ data: intakes, error, count }, { data: arts }, openCountResult] = await Promise.all([
    listQuery.range(fromIndex, fromIndex + EMAIL_PAGE_SIZE - 1),
    supabase.from("arts").select("id, name").order("name"),
    supabase
      .from("email_intakes")
      .select("id", { count: "exact", head: true })
      .in("status", ["revision", "error"]),
  ])

  const rows = (intakes ?? []) as EmailIntake[]
  const total = count ?? 0
  const pages = Math.max(1, Math.ceil(total / EMAIL_PAGE_SIZE))
  const tripIds = rows.map((row) => row.trip_id).filter(Boolean) as string[]
  const artName = new Map((arts ?? []).map((art) => [art.id, art.name]))

  const tripTokens = new Map<string, string>()
  if (tripIds.length > 0) {
    const { data: trips } = await supabase.from("trips").select("id, token").in("id", tripIds)
    for (const trip of trips ?? []) tripTokens.set(trip.id, trip.token)
  }

  const openCount = openCountResult.count ?? 0

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Emails</h1>
        <p className="text-sm text-muted-foreground">
          Bandeja del webhook inbound. Los correos completos crean un traslado con canal email; los
          incompletos quedan acá para revisión.
        </p>
      </div>

      <form action="/admin/email" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[220px_auto]">
        <Field label="Estado" htmlFor="status">
          <select
            id="status"
            name="status"
            className={controlClassName}
            defaultValue={filters.status}
          >
            <option value="">Todos</option>
            {EMAIL_INTAKE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex items-end gap-2">
          <Button type="submit">Filtrar</Button>
          <Link href="/admin/email" className={cn(buttonVariants({ variant: "outline" }))}>
            Limpiar
          </Link>
        </div>
      </form>

      {error ? (
        <p className="text-sm text-destructive">
          No se pudo leer la bandeja. Ejecutá `supabase/migrations/0003_email_ingest.sql` si todavía
          no existe la tabla. {error.message}
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {openCount} en revisión/error · {total} en esta vista
          </p>
          {rows.length === 0 ? (
            <p className="rounded-xl border bg-card px-4 py-8 text-sm text-muted-foreground">
              No hay correos con este filtro. El webhook es `POST /api/webhooks/email` con header
              `x-webhook-secret`.
            </p>
          ) : (
            <div className="grid gap-4">
              {rows.map((intake) => (
                <EmailIntakeCard
                  key={intake.id}
                  arts={arts ?? []}
                  intake={{
                    ...intake,
                    art_name: intake.art_id ? artName.get(intake.art_id) ?? null : null,
                    trip_token: intake.trip_id ? tripTokens.get(intake.trip_id) ?? null : null,
                  }}
                />
              ))}
            </div>
          )}

          {pages > 1 ? (
            <div className="flex items-center justify-between text-sm">
              <p className="text-muted-foreground">
                Página {filters.page} de {pages}
              </p>
              <div className="flex gap-2">
                {filters.page > 1 ? (
                  <Link
                    href={emailFilterQuery(filters, filters.page - 1)}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    Anterior
                  </Link>
                ) : null}
                {filters.page < pages ? (
                  <Link
                    href={emailFilterQuery(filters, filters.page + 1)}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    Siguiente
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
