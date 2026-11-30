import { CheckCircle2, ExternalLink } from "lucide-react"
import { TripSummary } from "@/components/signature/trip-summary"
import { buttonVariants } from "@/components/ui/button"
import { formatArgentina } from "@/lib/datetime"
import { cn } from "cn"
import type { SignerRelation, TripModality } from "@/types/database"

const relationLabel: Record<SignerRelation, string> = {
  titular: "Paciente titular",
  familiar_acompanante: "Familiar / acompañante",
}

export function SignedState({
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
  signerName,
  signerRelation,
  signedAt,
  signedPdfUrl,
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
  signerName: string | null
  signerRelation: SignerRelation | null
  signedAt: string | null
  signedPdfUrl: string | null
}) {
  return (
    <div className="grid gap-5">
      <div className="rounded-2xl border-2 border-emerald-700 bg-emerald-50 px-4 py-4 text-emerald-950">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-6 shrink-0" aria-hidden />
          <div className="grid gap-1">
            <p className="text-lg font-semibold">Comprobante firmado</p>
            <p className="text-base font-medium">{patientName}</p>
            <p className="text-sm leading-6">
              Este enlace ya no acepta otra firma.
              {signedAt ? ` Firmado el ${formatArgentina(signedAt)}.` : null}
            </p>
            {signerName ? (
              <p className="text-sm">
                Firmante: {signerName}
                {signerRelation ? ` · ${relationLabel[signerRelation]}` : null}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <TripSummary
        artName={artName}
        patientName={patientName}
        patientDni={patientDni}
        claimNumber={claimNumber}
        orderNumber={orderNumber}
        returnOrderNumber={returnOrderNumber}
        tripModality={tripModality}
        originAddress={originAddress}
        destinationAddress={destinationAddress}
        intermediateAddress={intermediateAddress}
        scheduledAt={scheduledAt}
        returnAt={returnAt}
      />

      {signedPdfUrl ? (
        <div className="grid gap-3">
          <a
            href={signedPdfUrl}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ size: "lg" }), "h-12")}
          >
            Ver comprobante PDF
            <ExternalLink data-icon="inline-end" />
          </a>
          <iframe
            title="Comprobante firmado"
            src={signedPdfUrl}
            className="h-[70vh] w-full rounded-2xl border-2 border-neutral-300 bg-white"
          />
        </div>
      ) : (
        <p className="rounded-xl border-2 border-amber-700 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          El viaje figura como firmado, pero no pudimos abrir el PDF ahora. Pedile una copia al
          administrador.
        </p>
      )}
    </div>
  )
}
