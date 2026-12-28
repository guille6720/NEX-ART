import Link from "next/link"
import { ConfirmReceipt } from "@/components/driver/confirm-receipt"
import { formatArgentina, argentinaIsoHasClock } from "@/lib/datetime"
import { TRIP_MODALITY_LABELS } from "@/lib/constants"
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
        <h2 className="text-sm font-semibold tracking-wide text-neutral-500 uppercase">
          Para realizar ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-neutral-300 px-4 py-6 text-sm text-neutral-500">
            No tenés viajes pendientes. Cuando te asignen uno, aparece acá.
          </p>
        ) : (
          <ul className="grid gap-3">
            {pending.map((trip) => (
              <li key={trip.id} className="rounded-2xl border-2 border-neutral-300 bg-white transition hover:border-neutral-950">
                <Link
                  href={`/chofer/${accessToken}/viaje/${trip.token}`}
                  className="block px-4 pt-4 pb-3"
                >
                  <p className="text-base font-semibold text-neutral-950">{trip.patient_name}</p>
                  <p className="mt-1 text-sm text-neutral-600">{whenLabel(trip.scheduled_at)}</p>
                  <p className="mt-2 text-xs leading-5 text-neutral-500">
                    {trip.origin_address} → {trip.destination_address}
                  </p>
                  <p className="mt-2 text-xs font-medium text-neutral-700">
                    {TRIP_MODALITY_LABELS[trip.trip_modality ?? "solo_ida"]}
                    {trip.claim_number ? ` · Siniestro ${trip.claim_number}` : ""}
                  </p>
                  <p className="mt-3 text-sm font-semibold text-neutral-950">Abrir y firmar →</p>
                </Link>
                <div className="px-4 pb-4">
                  <ConfirmReceipt key={trip.trip_revision} driverAccess={accessToken} tripAccess={trip.token}
                    revision={trip.trip_revision} receivedAt={trip.driver_received_at} surface="list" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-3">
        <h2 className="text-sm font-semibold tracking-wide text-neutral-500 uppercase">
          Últimos firmados ({done.length})
        </h2>
        {done.length === 0 ? (
          <p className="text-sm text-neutral-500">Todavía no hay vouchers firmados.</p>
        ) : (
          <ul className="grid gap-3">
            {done.map((trip) => (
              <li key={trip.id}>
                <Link
                  href={`/v/${trip.token}`}
                  className="block rounded-2xl border-2 border-emerald-700/40 bg-emerald-50 px-4 py-4"
                >
                  <p className="text-base font-semibold text-emerald-950">{trip.patient_name}</p>
                  <p className="mt-1 text-sm text-emerald-900">
                    Voucher firmado
                    {trip.signed_at ? ` · ${whenLabel(trip.signed_at)}` : ""}
                  </p>
                  <p className="mt-2 text-xs text-emerald-800">Ver voucher firmado →</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
