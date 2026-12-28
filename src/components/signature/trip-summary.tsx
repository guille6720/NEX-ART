import { PatientContact } from "@/components/driver/patient-contact"
import { TurnHighlight } from "@/components/turn-highlight"
import { TRIP_MODALITY_LABELS } from "@/lib/constants"
import type { TripModality } from "@/types/database"

export function TripSummary({
  artName,
  patientName,
  patientDni,
  patientPhone,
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
  /** Solo antes de firmar: el comprobante firmado no lo muestra. */
  patientPhone?: string | null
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
    {
      label: "DNI/CUIL/CUIT",
      value: patientDni?.trim() ? patientDni : "Se completa al firmar",
    },
    { label: "Origen del viaje", value: originAddress },
    ...(intermediateAddress
      ? [{ label: "Parada intermedia", value: intermediateAddress }]
      : []),
    { label: "Destino del viaje", value: destinationAddress },
  ]

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <TurnHighlight
        iso={scheduledAt}
        label={modality === "solo_retorno" ? "Turno de retorno" : "Turno"}
      />
      {returnAt ? <TurnHighlight iso={returnAt} label="Retorno" tone="soft" /> : null}
      <div className="grid gap-3 border-b px-4 py-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Paciente</p>
          <p className="text-2xl leading-tight font-bold break-words">{patientName}</p>
        </div>
        <PatientContact phone={patientPhone} scheduledAt={scheduledAt} />
      </div>
      <dl>
        {rows.map((row) => (
          <div key={row.label} className="grid gap-0.5 border-b px-4 py-3 last:border-b-0">
            <dt className="text-sm text-muted-foreground">{row.label}</dt>
            <dd className="text-base leading-snug font-medium break-words">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
