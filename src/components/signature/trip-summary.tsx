import { formatArgentina } from "@/lib/datetime"

export function TripSummary({
  artName,
  patientName,
  patientDni,
  claimNumber,
  originAddress,
  destinationAddress,
  scheduledAt,
}: {
  artName: string
  patientName: string
  patientDni: string
  claimNumber: string
  originAddress: string
  destinationAddress: string
  scheduledAt: string
}) {
  const rows = [
    { label: "ART", value: artName },
    { label: "Paciente", value: patientName },
    { label: "DNI", value: patientDni },
    { label: "Siniestro", value: claimNumber },
    { label: "Origen", value: originAddress },
    { label: "Destino", value: destinationAddress },
    { label: "Fecha", value: formatArgentina(scheduledAt) },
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
