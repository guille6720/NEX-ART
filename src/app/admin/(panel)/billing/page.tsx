import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { BillingExportButton } from "@/components/admin/billing-export-button"
import { controlClassName, Field } from "@/components/admin/field"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  BILLING_EXPORT_LIMIT,
  BILLING_PAGE_SIZE,
  billingFilterQuery,
  billingFiltersReady,
  parseBillingFilters,
} from "@/lib/admin/billing"
import {
  countOpenTripsInPeriod,
  createSignedVoucherUrls,
  listSignedTripsForBilling,
  summarizeByArt,
} from "@/lib/admin/billing-data"
import { requireUser } from "@/lib/admin/session"
import { argentinaMonthRange, formatArgentina } from "@/lib/datetime"
import { cn } from "cn"

export const metadata = {
  title: "Facturación · Traslados ART",
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const filters = parseBillingFilters(await searchParams)
  const ready = billingFiltersReady(filters)
  const { supabase } = await requireUser()

  const [{ data: arts }, listed, openCount] = await Promise.all([
    supabase.from("arts").select("id, name").order("name"),
    ready
      ? listSignedTripsForBilling(supabase, filters)
      : Promise.resolve({ trips: [], count: 0, error: null as string | null }),
    ready
      ? countOpenTripsInPeriod(supabase, filters)
      : Promise.resolve({ count: 0, error: null as string | null }),
  ])

  const pdfUrls = ready
    ? await createSignedVoucherUrls(supabase, listed.trips)
    : new Map<string, string | null>()

  const byArt = summarizeByArt(listed.trips)
  const total = listed.count
  const pages = Math.max(1, Math.ceil(total / BILLING_PAGE_SIZE))
  const monthCandidate =
    filters.from && filters.to && filters.from.slice(0, 7) === filters.to.slice(0, 7)
      ? filters.from.slice(0, 7)
      : ""
  const monthRange = monthCandidate ? argentinaMonthRange(monthCandidate) : null
  const monthValue =
    monthRange && monthRange.from === filters.from && monthRange.to === filters.to
      ? monthCandidate
      : ""

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Facturación</h1>
          <p className="text-sm text-muted-foreground">
            Exportá los PDF firmados por ART y período. El filtro usa la fecha de firma en hora de
            Argentina.
          </p>
        </div>
        {ready ? (
          <BillingExportButton
            filters={filters}
            count={Math.min(total, BILLING_EXPORT_LIMIT)}
            disabled={total === 0 || Boolean(listed.error)}
          />
        ) : null}
      </div>

      <form action="/admin/billing" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Mes rápido" htmlFor="month">
          <Input id="month" name="month" type="month" defaultValue={monthValue} />
        </Field>
        <Field label="Desde" htmlFor="from">
          <Input id="from" name="from" type="date" defaultValue={filters.from} />
        </Field>
        <Field label="Hasta" htmlFor="to">
          <Input id="to" name="to" type="date" defaultValue={filters.to} />
        </Field>
        <Field label="ART" htmlFor="art">
          <select id="art" name="art" className={controlClassName} defaultValue={filters.artId}>
            <option value="">Todas</option>
            {(arts ?? []).map((art) => (
              <option key={art.id} value={art.id}>
                {art.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Buscar" htmlFor="q">
          <Input
            id="q"
            name="q"
            defaultValue={filters.q}
            placeholder="Paciente, DNI o siniestro"
          />
        </Field>
        <div className="flex items-end gap-2">
          <Button type="submit">Filtrar</Button>
          <Link href="/admin/billing" className={cn(buttonVariants({ variant: "outline" }))}>
            Limpiar
          </Link>
        </div>
      </form>

      {!ready ? (
        <p className="rounded-xl border bg-card px-4 py-6 text-sm text-muted-foreground">
          Elegí un mes o un rango desde/hasta para ver el resumen y descargar el ZIP. Si cargás solo
          el mes, se toma el mes completo.
        </p>
      ) : listed.error ? (
        <p className="text-sm text-destructive">{listed.error}</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <SummaryCard label="Firmados en el período" value={String(total)} />
            <SummaryCard
              label="ARTs en esta página"
              value={String(byArt.length)}
              hint={
                filters.artId
                  ? "Filtro por una sola ART"
                  : "En el ZIP habrá una carpeta por ART"
              }
            />
            <SummaryCard
              label="Sin firmar (programados)"
              value={String(openCount.count)}
              hint="Pendientes o asignados con fecha programada en el mismo rango"
              tone={openCount.count > 0 ? "warn" : "ok"}
            />
          </div>

          {openCount.count > 0 ? (
            <p className="rounded-xl border border-amber-700/30 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              Hay {openCount.count} traslados pendientes o asignados con fecha programada en este
              período. No entran al ZIP hasta que estén firmados.
            </p>
          ) : null}

          {total > BILLING_EXPORT_LIMIT ? (
            <p className="rounded-xl border px-3 py-2 text-sm text-muted-foreground">
              Hay más de {BILLING_EXPORT_LIMIT} comprobantes. El ZIP exporta como máximo{" "}
              {BILLING_EXPORT_LIMIT}; acotá el rango o filtrá por ART.
            </p>
          ) : null}

          {byArt.length > 1 ? (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">ART</th>
                    <th className="px-3 py-2 font-medium">En esta página</th>
                  </tr>
                </thead>
                <tbody>
                  {byArt.map((item) => (
                    <tr key={item.artId} className="border-t">
                      <td className="px-3 py-2">{item.artName}</td>
                      <td className="px-3 py-2">{item.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Firma</th>
                  <th className="px-3 py-2 font-medium">Paciente</th>
                  <th className="px-3 py-2 font-medium">Recorrido</th>
                  <th className="px-3 py-2 font-medium">Firmante</th>
                  <th className="px-3 py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {listed.trips.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-muted-foreground">
                      No hay comprobantes firmados para estos filtros.
                    </td>
                  </tr>
                ) : (
                  listed.trips.map((trip) => {
                    const pdfUrl = pdfUrls.get(trip.id)
                    return (
                      <tr key={trip.id} className="border-t align-top">
                        <td className="px-3 py-3 whitespace-nowrap">
                          {trip.signed_at ? formatArgentina(trip.signed_at) : "—"}
                          <p className="text-xs text-muted-foreground">{trip.art_name}</p>
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-medium">{trip.patient_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {trip.patient_dni ? `DNI ${trip.patient_dni}` : "DNI pendiente"}
                            {trip.claim_number ? ` · Siniestro ${trip.claim_number}` : ""}
                          </p>
                        </td>
                        <td className="max-w-56 px-3 py-3 text-xs text-muted-foreground">
                          <p className="truncate" title={trip.origin_address}>
                            {trip.origin_address}
                          </p>
                          <p className="truncate" title={trip.destination_address}>
                            {trip.destination_address}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <p>{trip.signer_name ?? "—"}</p>
                          {trip.signer_relation === "familiar_acompanante" ? (
                            <Badge variant="outline">Familiar / acompañante</Badge>
                          ) : (
                            <Badge variant="secondary">Titular</Badge>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {pdfUrl ? (
                            <a
                              href={pdfUrl}
                              target="_blank"
                              rel="noreferrer"
                              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                            >
                              PDF
                              <ExternalLink data-icon="inline-end" />
                            </a>
                          ) : (
                            <span className="text-xs text-destructive">PDF ausente</span>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {pages > 1 ? (
            <div className="flex items-center justify-between text-sm">
              <p className="text-muted-foreground">
                Página {filters.page} de {pages}
              </p>
              <div className="flex gap-2">
                {filters.page > 1 ? (
                  <Link
                    href={billingFilterQuery(filters, filters.page - 1)}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    Anterior
                  </Link>
                ) : null}
                {filters.page < pages ? (
                  <Link
                    href={billingFilterQuery(filters, filters.page + 1)}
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

function SummaryCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string
  value: string
  hint?: string
  tone?: "default" | "warn" | "ok"
}) {
  return (
    <div
      className={cn(
        "rounded-xl border bg-card px-3 py-3",
        tone === "warn" && "border-amber-700/30 bg-amber-50",
        tone === "ok" && "border-emerald-700/20 bg-emerald-50",
      )}
    >
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}
