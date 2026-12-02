import { connection } from "next/server"
import { SignForm } from "@/components/signature/sign-form"
import { NexArtLogo } from "@/components/nex-art-logo"
import {
  CancelledTripState,
  InvalidTokenState,
  MissingTemplateNotice,
} from "@/components/signature/status-panels"
import { SignedState } from "@/components/signature/signed-state"
import { TripSummary } from "@/components/signature/trip-summary"
import { argentinaIsoHasClock, formatArgentina } from "@/lib/datetime"
import { getPublicTripByToken } from "@/lib/public/trips"
import { isPublicTripToken } from "@/lib/public/token"

export const instant = false

export const metadata = {
  title: "Firma del traslado · Traslados ART",
  robots: {
    index: false,
    follow: false,
  },
}

export default async function PublicSignPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  await connection()
  const { token } = await params

  if (!isPublicTripToken(token)) {
    return (
      <PublicShell>
        <InvalidTokenState />
      </PublicShell>
    )
  }

  const view = await getPublicTripByToken(token)
  if (!view) {
    return (
      <PublicShell>
        <InvalidTokenState />
      </PublicShell>
    )
  }

  const { trip, art, signedPdfUrl } = view

  if (trip.status === "cancelado") {
    return (
      <PublicShell>
        <CancelledTripState />
      </PublicShell>
    )
  }

  if (trip.status === "firmado") {
    return (
      <PublicShell>
        <SignedState
          artName={art.name}
          patientName={trip.patient_name}
          patientDni={trip.patient_dni}
          claimNumber={trip.claim_number}
          orderNumber={trip.order_number}
          returnOrderNumber={trip.return_order_number}
          tripModality={trip.trip_modality}
          originAddress={trip.origin_address}
          destinationAddress={trip.destination_address}
          intermediateAddress={trip.intermediate_address}
          scheduledAt={trip.scheduled_at}
          returnAt={trip.return_at}
          signerName={trip.signer_name}
          signerRelation={trip.signer_relation}
          signedAt={trip.signed_at}
          signedPdfUrl={signedPdfUrl}
        />
      </PublicShell>
    )
  }

  const canSign = trip.status === "pendiente" || trip.status === "asignado"
  if (!canSign) {
    return (
      <PublicShell>
        <InvalidTokenState />
      </PublicShell>
    )
  }

  const dualSignatures = (trip.trip_modality ?? "solo_ida") === "ida_retorno"
  const formatWhen = (iso: string) =>
    formatArgentina(iso, argentinaIsoHasClock(iso))

  return (
    <PublicShell>
      <div className="grid gap-5">
        <header className="grid gap-1">
          <p className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
            Firma del traslado
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
            {trip.patient_name}
          </h1>
          <p className="text-sm leading-6 text-neutral-600">
            {dualSignatures
              ? "Este viaje tiene ida y retorno: firmá los dos tramos en este enlace."
              : "Confirmá el viaje y registrá la firma del paciente o de su acompañante."}
          </p>
        </header>

        <TripSummary
          artName={art.name}
          patientName={trip.patient_name}
          patientDni={trip.patient_dni}
          claimNumber={trip.claim_number}
          orderNumber={trip.order_number}
          returnOrderNumber={trip.return_order_number}
          tripModality={trip.trip_modality}
          originAddress={trip.origin_address}
          destinationAddress={trip.destination_address}
          intermediateAddress={trip.intermediate_address}
          scheduledAt={trip.scheduled_at}
          returnAt={trip.return_at}
        />

        {!art.template_pdf_url ? (
          <MissingTemplateNotice />
        ) : (
          <SignForm
            token={trip.token}
            revision={trip.trip_revision}
            patientName={trip.patient_name}
            patientDni={trip.patient_dni}
            dualSignatures={dualSignatures}
            outboundLabel="Ida"
            returnLabel="Retorno"
            outboundSummary={
              dualSignatures
                ? `${trip.origin_address} → ${trip.destination_address} · ${formatWhen(trip.scheduled_at)}${
                    trip.order_number ? ` · Orden ${trip.order_number}` : ""
                  }`
                : null
            }
            returnSummary={
              dualSignatures
                ? `${trip.destination_address} → ${trip.origin_address} · ${formatWhen(
                    trip.return_at ?? trip.scheduled_at,
                  )}${
                    trip.return_order_number || trip.order_number
                      ? ` · Orden ${trip.return_order_number ?? trip.order_number}`
                      : ""
                  }`
                : null
            }
          />
        )}
      </div>
    </PublicShell>
  )
}

function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-full bg-neutral-100 text-neutral-950">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-6 pb-10">
        <NexArtLogo />
        {children}
      </div>
    </main>
  )
}
