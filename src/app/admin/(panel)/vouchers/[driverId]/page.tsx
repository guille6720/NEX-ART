import Link from "next/link"
import { FileText, FolderOpen } from "lucide-react"
import { Field } from "@/components/admin/field"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  createDriverVoucherUrls,
  listSignedTripsForDriver,
  voucherFileName,
} from "@/lib/admin/driver-vouchers"
import { requireUser } from "@/lib/admin/session"
import { cn } from "cn"

export const metadata = {
  title: "Carpeta del chofer · Traslados ART",
}

function readParam(value: string | string[] | undefined) {
  return typeof value === "string" ? value : ""
}

export default async function DriverVouchersPage({
  params,
  searchParams,
}: {
  params: Promise<{ driverId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { driverId } = await params
  const query = await searchParams
  const from = readParam(query.from)
  const to = readParam(query.to)
  const pageNumber = Number(readParam(query.page))
  const page = Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= 10_000 ? pageNumber : 1
  const folderPath = `/admin/vouchers/${driverId}`
  function pageLink(nextPage: number) {
    const filters = new URLSearchParams({ page: String(nextPage) })
    if (from) filters.set("from", from)
    if (to) filters.set("to", to)
    return `${folderPath}?${filters}`
  }
  const { supabase } = await requireUser()

  const { data: driver } = await supabase
    .from("drivers")
    .select("id, name, active")
    .eq("id", driverId)
    .maybeSingle()

  if (!driver) {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-destructive">No encontramos ese chofer.</p>
        <Link href="/admin/vouchers" className={cn(buttonVariants({ variant: "outline" }))}>
          Volver a carpetas
        </Link>
      </div>
    )
  }

  const { trips, hasNextPage, error } = await listSignedTripsForDriver(supabase, driverId, {
    from: from || undefined,
    to: to || undefined,
    page,
  })
  const pdfUrls = await createDriverVoucherUrls(supabase, trips)

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            <Link href="/admin/vouchers" className="underline">
              Carpetas
            </Link>
            {" / "}
            {driver.name}
          </p>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <FolderOpen className="size-6 text-amber-700" aria-hidden />
            {driver.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {"PDF firmados"}
            {!driver.active ? " · chofer inactivo" : ""}
          </p>
        </div>
      </div>

      <form
        action={folderPath}
        className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-4"
      >
        <Field label="Desde" htmlFor="from">
          <Input id="from" name="from" type="date" defaultValue={from} />
        </Field>
        <Field label="Hasta" htmlFor="to">
          <Input id="to" name="to" type="date" defaultValue={to} />
        </Field>
        <div className="flex items-end gap-2 sm:col-span-2">
          <Button type="submit">Filtrar</Button>
          <Link
            href={folderPath}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Limpiar
          </Link>
        </div>
      </form>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {!error && trips.length === 0 ? (
        <p className="rounded-xl border bg-card px-4 py-8 text-sm text-muted-foreground">
          {from || to || page > 1
            ? "No hay comprobantes en esta página con los filtros seleccionados."
            : "Cuando el chofer firme un viaje, el PDF aparece acá con el nombre del paciente y la fecha."}
        </p>
      ) : null}
      {!error && (page > 1 || hasNextPage) ? (
        <nav aria-label="Páginas de comprobantes" className="flex items-center gap-3">
          {page > 1 ? (
            <Link href={pageLink(page - 1)} className={cn(buttonVariants({ variant: "outline" }))}>Anterior</Link>
          ) : null}
          <span className="text-sm text-muted-foreground">Página {page}</span>
          {hasNextPage && page < 10_000 ? (
            <Link href={pageLink(page + 1)} className={cn(buttonVariants({ variant: "outline" }))}>Siguiente</Link>
          ) : null}
        </nav>
      ) : null}

      {trips.length > 0 ? (
        <ul className="divide-y rounded-xl border bg-card">
          {trips.map((trip) => {
            const pdf = pdfUrls.get(trip.id)
            const fileName = voucherFileName(trip)
            return (
              <li key={trip.id}>
                {pdf ? (
                  <a
                    href={pdf}
                    target="_blank"
                    rel="noreferrer"
                    download={fileName}
                    className="flex items-center gap-3 px-4 py-3 transition hover:bg-muted/50"
                    title={`Abrir ${fileName}`}
                  >
                    <FileText className="size-5 shrink-0 text-red-700" aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-medium">{fileName}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{trip.art_name}</span>
                  </a>
                ) : (
                  <div className="flex items-center gap-3 px-4 py-3 text-muted-foreground">
                    <FileText className="size-5 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{fileName}</span>
                    <span className="shrink-0 text-xs text-destructive">PDF no disponible</span>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
