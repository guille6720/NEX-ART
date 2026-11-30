import { argentinaIsoHasClock, formatArgentina } from "@/lib/datetime"
import { TRIP_MODALITY_LABELS } from "@/lib/constants"
import type { TripModality } from "@/types/database"

function formatTripWhen(iso: string) {
  return formatArgentina(iso, argentinaIsoHasClock(iso))
}

export function TripSummary({
  artName,
  patientName,
  patientDni,
  claimNumber,
  orderNumber,
  returnOrderNumber,
  tripModality,
  originAddress,
  destinationAddress,
  intermediateAddress,
  scheduledAt,
  returnAt,
}: {
  artName: string
  patientName: string
  patientDni?: string | null
  claimNumber?: string | null
  orderNumber?: string | null
  returnOrderNumber?: string | null
  tripModality?: TripModality | null
  originAddress: string
  destinationAddress: string
  intermediateAddress?: string | null
  scheduledAt: string
  returnAt?: string | null
}) {
  const modality = tripModality ?? "solo_ida"
  const scheduledLabel = modality === "solo_retorno"
    ? argentinaIsoHasClock(scheduledAt)
      ? "Fecha / Hora retorno"
      : "Fecha retorno"
    : argentinaIsoHasClock(scheduledAt)
      ? "Fecha / Hora ida"
      : "Fecha ida"
  const orderRows =
    modality === "ida_retorno" && (orderNumber || returnOrderNumber)
      ? [
          ...(orderNumber ? [{ label: "Nº de Orden ida", value: orderNumber }] : []),
          ...((returnOrderNumber || orderNumber)
            ? [
                {
                  label: "Nº de Orden retorno",
                  value: returnOrderNumber || orderNumber || "",
                },
              ]
            : []),
        ]
      : orderNumber
        ? [{ label: "Nº de Orden", value: orderNumber }]
        : []

  const rows = [
    { label: "ART / Empresa", value: artName },
    ...orderRows,
    { label: "Tipo de viaje", value: TRIP_MODALITY_LABELS[modality] },
    ...(claimNumber ? [{ label: "Nº de Siniestro", value: claimNumber }] : []),
    { label: "Apellido y Nombre", value: patientName },
    {
      label: "DNI/CUIL/CUIT",
      value: patientDni?.trim() ? patientDni : "Se completa al firmar",
    },
    { label: "Origen del viaje", value: originAddress },
    ...(intermediateAddress
      ? [{ label: "Parada intermedia", value: intermediateAddress }]
      : []),
    { label: "Destino del viaje", value: destinationAddress },
    { label: scheduledLabel, value: formatTripWhen(scheduledAt) },
    ...(returnAt
      ? [
          {
            label: argentinaIsoHasClock(returnAt) ? "Hora retorno" : "Fecha retorno",
            value: formatTripWhen(returnAt),
          },
        ]
      : []),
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
