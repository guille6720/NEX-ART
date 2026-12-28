import Link from "next/link"
import { CheckCircle2, CirclePlus, CircleX, Clock, Pencil, UserCheck } from "lucide-react"
import { AssignDriverSelect } from "@/components/admin/assign-driver-select"
import { controlClassName, Field } from "@/components/admin/field"
import { TripShareButtons } from "@/components/admin/trip-share-buttons"
import { DeleteTripButton } from "@/components/admin/delete-trip-button"
import { TripReceiptRefresh } from "@/components/admin/trip-receipt-refresh"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { INTAKE_CHANNELS, TRIP_MODALITY_LABELS, TRIP_STATUSES } from "@/lib/constants"
import { TRIP_PAGE_SIZE, parseTripFilters, tripFilterQuery } from "@/lib/admin/filters"
import { INTAKE_CHANNEL_LABELS, TRIP_STATUS_LABELS } from "@/lib/admin/labels"
import { requireUser } from "@/lib/admin/session"
import {
  argentinaDayEndIso,
  argentinaDayStartIso,
  argentinaTurn,
  formatArgentina,
} from "@/lib/datetime"
import { cn } from "cn"
import type { TripStatus } from "@/types/database"

export const metadata = {
  title: "Traslados · Traslados ART",
}

const statusStyle: Record<TripStatus, { icon: typeof Clock; color: string }> = {
  pendiente: { icon: Clock, color: "bg-amber-100 text-amber-900" },
  asignado: { icon: UserCheck, color: "bg-blue-100 text-blue-900" },
  firmado: { icon: CheckCircle2, color: "bg-emerald-100 text-emerald-900" },
  cancelado: { icon: CircleX, color: "bg-red-100 text-red-900" },
}

export default async function TripsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const filters = parseTripFilters(await searchParams)
  const { supabase } = await requireUser()
  const fromIndex = (filters.page - 1) * TRIP_PAGE_SIZE

  let query = supabase
    .from("trips")
    .select("*", { count: "exact" })
    .order("scheduled_at", { ascending: false })

  if (filters.status) query = query.eq("status", filters.status)
  if (filters.canal) query = query.eq("canal_ingreso", filters.canal)
  if (filters.artId) query = query.eq("art_id", filters.artId)
  if (filters.q) {
    const term = filters.q
    query = query.or(
      `patient_name.ilike.%${term}%,patient_dni.ilike.%${term}%,claim_number.ilike.%${term}%`,
    )
  }
  const fromIso = filters.from ? argentinaDayStartIso(filters.from) : null
  const toIso = filters.to ? argentinaDayEndIso(filters.to) : null
  if (fromIso) query = query.gte("scheduled_at", fromIso)
  if (toIso) query = query.lte("scheduled_at", toIso)

  const [{ data: trips, error, count }, { data: arts }, { data: drivers }, counts] =
    await Promise.all([
      query.range(fromIndex, fromIndex + TRIP_PAGE_SIZE - 1),
      supabase.from("arts").select("id, name").order("name"),
      supabase.from("drivers").select("id, name, phone, active, access_token").order("name"),
      Promise.all(
        TRIP_STATUSES.map(async (status) => {
          const result = await supabase
            .from("trips")
            .select("id", { count: "exact", head: true })
            .eq("status", status)
          return [status, result.count ?? 0] as const
        }),
      ),
    ])

  const artName = new Map((arts ?? []).map((art) => [art.id, art.name]))
  const driverById = new Map((drivers ?? []).map((driver) => [driver.id, driver]))
  const watchingReceipts = (trips ?? []).some((trip) =>
    trip.driver_id && !trip.driver_received_at && (trip.status === "pendiente" || trip.status === "asignado"),
  )
  const total = count ?? 0
  const pages = Math.max(1, Math.ceil(total / TRIP_PAGE_SIZE))

  return (
    <div className="grid gap-6">
      <div className="scene-hero flex flex-wrap items-start justify-between gap-3 rounded-2xl px-5 pt-5">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Traslados</h1>
          <p className="text-base">{total} en esta vista</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <TripReceiptRefresh watching={watchingReceipts} />
          <Link href="/admin/trips/new" className={cn(buttonVariants({ variant: "outline" }))}>
            <CirclePlus aria-hidden />
            Cargar traslados
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {counts.map(([status, value]) => {
          const { icon: Icon, color } = statusStyle[status]
          return (
            <Link
              key={status}
              href={tripFilterQuery({ ...filters, status, page: 1 })}
              className="flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-sm transition-colors hover:border-primary"
            >
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", color)}>
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-2xl leading-none font-bold">{value}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{TRIP_STATUS_LABELS[status]}</span>
              </span>
            </Link>
          )
        })}
      </div>

      <form action="/admin" className="grid gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Buscar" htmlFor="q">
          <Input id="q" name="q" defaultValue={filters.q} placeholder="Paciente, DNI o siniestro" />
        </Field>
        <Field label="Estado" htmlFor="status">
          <select id="status" name="status" className={controlClassName} defaultValue={filters.status}>
            <option value="">Todos</option>
            {TRIP_STATUSES.map((status) => (
              <option key={status} value={status}>
                {TRIP_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Canal" htmlFor="canal">
          <select id="canal" name="canal" className={controlClassName} defaultValue={filters.canal}>
            <option value="">Todos</option>
            {INTAKE_CHANNELS.map((canal) => (
              <option key={canal} value={canal}>
                {INTAKE_CHANNEL_LABELS[canal]}
              </option>
            ))}
          </select>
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
        <Field label="Desde" htmlFor="from">
          <Input id="from" name="from" type="date" defaultValue={filters.from} />
        </Field>
        <Field label="Hasta" htmlFor="to">
          <Input id="to" name="to" type="date" defaultValue={filters.to} />
        </Field>
        <div className="flex items-end gap-2">
          <Button type="submit">Filtrar</Button>
          <Link href="/admin" className={cn(buttonVariants({ variant: "outline" }))}>
            Limpiar
          </Link>
        </div>
      </form>

      {error ? (
        <p className="text-sm text-destructive">
          No se pudieron leer los traslados. Si la base todavía no tiene `canal_ingreso` o `cuit`, ejecutá{" "}
          `supabase/migrations/0002_admin.sql`. {error.message}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm">
          <table className="block w-full text-left text-sm xl:table">
            <thead className="hidden bg-muted/50 text-xs text-muted-foreground xl:table-header-group">
              <tr>
                <th className="px-3 py-2 font-medium">Turno</th>
                <th className="px-3 py-2 font-medium">Paciente</th>
                <th className="px-3 py-2 font-medium">Recorrido</th>
                <th className="px-3 py-2 font-medium">Estado</th>
                <th className="px-3 py-2 font-medium">Chofer</th>
                <th className="px-3 py-2 font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="block xl:table-row-group">
              {(trips ?? []).length === 0 ? (
                <tr className="block xl:table-row">
                  <td colSpan={6} className="block px-3 py-8 text-muted-foreground xl:table-cell">
                    No hay traslados con estos filtros.
                  </td>
                </tr>
              ) : (
                (trips ?? []).map((trip) => {
                  const turn = argentinaTurn(trip.scheduled_at, "short")
                  return (
                  <tr key={trip.id} className="grid grid-cols-1 gap-y-2 border-t py-3 align-top sm:grid-cols-2 xl:table-row">
                    <td className="block px-3 whitespace-nowrap xl:table-cell xl:py-3">
                      <div className="inline-grid min-w-28 rounded-xl bg-secondary px-3 py-2 text-secondary-foreground">
                        <span className="text-sm font-semibold">{turn.day}</span>
                        <span className={turn.time ? "text-xl leading-tight font-bold tabular-nums" : "text-sm"}>
                          {turn.time ?? "Sin hora"}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {INTAKE_CHANNEL_LABELS[trip.canal_ingreso]}
                      </p>
                    </td>
                    <td className="block px-3 xl:table-cell xl:py-3">
                      <p className="text-lg leading-tight font-bold">{trip.patient_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {trip.patient_dni ? `DNI ${trip.patient_dni}` : "DNI pendiente"}
                        {trip.claim_number ? ` · Siniestro ${trip.claim_number}` : ""}
                        {trip.order_number ? ` · Orden ${trip.order_number}` : ""}
                        {" · "}{TRIP_MODALITY_LABELS[trip.trip_modality ?? "solo_ida"]}
                      </p>
                      {trip.patient_phone ? (
                        <p className="text-xs text-muted-foreground">Tel. {trip.patient_phone}</p>
                      ) : null}
                      <p className="text-xs text-muted-foreground">{artName.get(trip.art_id) ?? "ART"}</p>
                    </td>
                    <td className="block min-w-0 px-3 text-xs text-muted-foreground xl:table-cell xl:max-w-56 xl:py-3">
                      <p className="truncate" title={trip.origin_address}>
                        {trip.origin_address}
                      </p>
                      <p className="truncate" title={trip.destination_address}>
                        {trip.destination_address}
                      </p>
                    </td>
                    <td className="block px-3 xl:table-cell xl:py-3">
                      <Badge className={cn("h-6 px-2.5", statusStyle[trip.status].color)}>{TRIP_STATUS_LABELS[trip.status]}</Badge>
                      {trip.driver_received_at ? (
                        <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          Recepción confirmada
                          <span className="block font-normal">{formatArgentina(trip.driver_received_at, true)}</span>
                        </p>
                      ) : trip.driver_id && (trip.status === "pendiente" || trip.status === "asignado") ? (
                        <p className="mt-1 text-xs text-muted-foreground">Recepción pendiente</p>
                      ) : null}
                    </td>
                    <td className="block min-w-0 px-3 xl:table-cell xl:min-w-40 xl:py-3">
                      <AssignDriverSelect
                        tripId={trip.id}
                        driverId={trip.driver_id}
                        status={trip.status}
                        drivers={drivers ?? []}
                      />
                    </td>
                    <td className="block space-y-2 px-3 xl:table-cell xl:py-3">
                      <div className="flex flex-wrap gap-1">
                        {trip.status === "pendiente" || trip.status === "asignado" ? (
                          <Link href={`/admin/trips/${trip.id}/editar`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
                            <Pencil aria-hidden />
                            Editar
                          </Link>
                        ) : null}
                        {trip.status !== "firmado" && !trip.signed_pdf_url ? (
                          <DeleteTripButton tripId={trip.id} patientName={trip.patient_name} />
                        ) : null}
                      </div>
                      <TripShareButtons
                        token={trip.token}
                        patientName={trip.patient_name}
                        scheduledAt={trip.scheduled_at}
                        phone={trip.driver_id ? driverById.get(trip.driver_id)?.phone : null}
                        driverAccess={trip.driver_id ? driverById.get(trip.driver_id)?.access_token : null}
                      />
                    </td>
                  </tr>
                  )
                })
              )}
            </tbody>
          </table>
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
                href={tripFilterQuery(filters, filters.page - 1)}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Anterior
              </Link>
            ) : null}
            {filters.page < pages ? (
              <Link
                href={tripFilterQuery(filters, filters.page + 1)}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Siguiente
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
