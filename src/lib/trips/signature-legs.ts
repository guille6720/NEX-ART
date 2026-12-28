import { argentinaIsoHasClock, formatArgentina } from "@/lib/datetime"
import { buildTripLegs } from "@/lib/trips/modality"
import type { Trip } from "@/types/database"

export type SignatureLeg = {
  label: string
  /** Recorrido, fecha y orden del tramo. Null si el viaje tiene un solo tramo. */
  summary: string | null
}

/** Un casillero de firma por tramo, en el mismo orden que los ejemplares del voucher. */
export function signatureLegsForTrip(trip: Trip): SignatureLeg[] {
  const legs = buildTripLegs({
    modality: trip.trip_modality,
    originAddress: trip.origin_address,
    destinationAddress: trip.destination_address,
    intermediateAddress: trip.intermediate_address,
    scheduledAt: trip.scheduled_at,
    returnAt: trip.return_at,
  })
  if (legs.length === 1) return [{ label: legs[0].label, summary: null }]

  return legs.map((leg) => {
    const order =
      leg.label === "Retorno" ? trip.return_order_number || trip.order_number : trip.order_number
    return {
      label: leg.label,
      summary: [
        `${leg.origin} → ${leg.destination}`,
        formatArgentina(leg.at, argentinaIsoHasClock(leg.at)),
        ...(order ? [`Orden ${order}`] : []),
      ].join(" · "),
    }
  })
}
