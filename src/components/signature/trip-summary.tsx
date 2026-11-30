import { formatArgentina } from "@/lib/datetime"
import { TRIP_MODALITY_LABELS } from "@/lib/constants"
import type { TripModality } from "@/types/database"

export function TripSummary({
  artName,
  patientName,
  patientDni,
  claimNumber,
  orderNumber,
  tripModality,
  originAddress,
  destinationAddress,
  intermediateAddress,
  scheduledAt,
  returnAt,
}: {
  artName: string
  patientName: string
  patientDni: string
  claimNumber?: string | null
  orderNumber?: string | null
  tripModality?: TripModality | null
  originAddress: string
  destinationAddress: string
  intermediateAddress?: string | null
  scheduledAt: string
  returnAt?: string | null
}) {
  const modality = tripModality ?? "solo_ida"
  const rows = [
    { label: "ART / Empresa", value: artName },
    ...(orderNumber ? [{ label: "Nº de Orden", value: orderNumber }] : []),
    { label: "Tipo de viaje", value: TRIP_MODALITY_LABELS[modality] },
    ...(claimNumber ? [{ label: "Nº de Siniestro", value: claimNumber }] : []),
    { label: "Apellido y Nombre", value: patientName },
    { label: "DNI/CUIL/CUIT", value: patientDni },
    { label: "Origen del viaje", value: originAddress },
    ...(intermediateAddress
      ? [{ label: "Parada intermedia", value: intermediateAddress }]
      : []),
    { label: "Destino del viaje", value: destinationAddress },
    { label: modality === "solo_retorno" ? "Fecha / Hora retorno" : "Fecha / Hora ida", value: formatArgentina(scheduledAt) },
    ...(returnAt ? [{ label: "Hora retorno", value: formatArgentina(returnAt) }] : []),
  ]

  return (
    <dl className="overflow-hidden rounded-2xl border-2 border-foreground/15 bg-white">
      {rows.map((row) => (
        <div
          key={row.label}
          className="grid gap-0.5 border-b border-foreground/10 px-4 py-3 last:border-b-0"
        >
          <dt className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
            {row.label}
          </dt>
          <dd className="text-base leading-snug font-semibold text-neutral-950 break-words">
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
