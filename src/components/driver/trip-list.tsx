import Link from "next/link"
import { CheckCircle2, ChevronRight, MapPin, Navigation, PenLine } from "lucide-react"
import { ConfirmReceipt } from "@/components/driver/confirm-receipt"
import { PatientContact } from "@/components/driver/patient-contact"
import { TurnHighlight } from "@/components/turn-highlight"
import { buttonVariants } from "@/components/ui/button"
import { formatArgentina, argentinaIsoHasClock } from "@/lib/datetime"
import { TRIP_MODALITY_LABELS } from "@/lib/constants"
import { cn } from "cn"
import type { Trip } from "@/types/database"

function whenLabel(iso: string) {
  return formatArgentina(iso, argentinaIsoHasClock(iso))
}

export function DriverTripList({
  accessToken,
  pending,
  done,
}: {
  accessToken: string
  pending: Trip[]
  done: Trip[]
}) {
  return (
    <div className="grid gap-6">
      <section className="grid gap-3">
        <h2 className="text-lg font-bold">
          Para realizar ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p className="rounded-2xl border bg-card px-4 py-6 text-base text-muted-foreground shadow-sm">
            No tenés viajes pendientes. Cuando te asignen uno, aparece acá.
          </p>
        ) : (
          <ul className="grid gap-4">
            {pending.map((trip) => (
              <li key={trip.id} className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                <Link href={`/chofer/${accessToken}/viaje/${trip.token}`} className="block">
                  <TurnHighlight
                    iso={trip.scheduled_at}
                    label={trip.trip_modality === "solo_retorno" ? "Turno de retorno" : "Turno"}
                  />
                  <div className="grid gap-3 px-4 pt-4 pb-3">
                    <p className="text-2xl leading-tight font-bold break-words">{trip.patient_name}</p>
                    <div className="grid gap-2 text-sm leading-5">
                      <p className="flex gap-2">
                        <Navigation className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                        <span><span className="sr-only">Origen: </span>{trip.origin_address}</span>
                      </p>
                      <p className="flex gap-2">
                        <MapPin className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden />
                        <span><span className="sr-only">Destino: </span>{trip.destination_address}</span>
                      </p>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {TRIP_MODALITY_LABELS[trip.trip_modality ?? "solo_ida"]}
                      {trip.claim_number ? ` · Siniestro ${trip.claim_number}` : ""}
                    </p>
                    <span className={cn(buttonVariants({ size: "lg" }), "w-full")}>
                      <PenLine aria-hidden />
                      Abrir y firmar
                    </span>
                  </div>
                </Link>
                <div className="grid gap-4 px-4 pb-4">
                  <PatientContact phone={trip.patient_phone} scheduledAt={trip.scheduled_at} />
                  <ConfirmReceipt key={trip.trip_revision} driverAccess={accessToken} tripAccess={trip.token}
                    revision={trip.trip_revision} receivedAt={trip.driver_received_at} surface="list" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-3">
        <h2 className="text-lg font-bold">
          Últimos firmados ({done.length})
        </h2>
        {done.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay vouchers firmados.</p>
        ) : (
          <ul className="grid gap-3">
            {done.map((trip) => (
              <li key={trip.id}>
                <Link
                  href={`/v/${trip.token}`}
                  className="flex items-center gap-3 rounded-2xl border border-emerald-700/30 bg-emerald-50 px-4 py-3 shadow-sm"
                >
                  <CheckCircle2 className="size-6 shrink-0 text-emerald-700" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-lg leading-tight font-bold break-words text-emerald-950">{trip.patient_name}</p>
                    <p className="mt-1 text-sm text-emerald-900">
                      Voucher firmado
                      {trip.signed_at ? ` · ${whenLabel(trip.signed_at)}` : ""}
                    </p>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-emerald-800" aria-hidden />
                  <span className="sr-only">Ver voucher firmado</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
