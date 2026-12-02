import Link from "next/link"
import { connection } from "next/server"
import { SignForm } from "@/components/signature/sign-form"
import { ConfirmReceipt } from "@/components/driver/confirm-receipt"
import {
  CancelledTripState,
  InvalidTokenState,
  MissingTemplateNotice,
} from "@/components/signature/status-panels"
import { SignedState } from "@/components/signature/signed-state"
import { TripSummary } from "@/components/signature/trip-summary"
import { argentinaIsoHasClock, formatArgentina } from "@/lib/datetime"
import { getDriverByAccessToken, isDriverAccessToken } from "@/lib/driver/access"
import { getPublicTripByToken } from "@/lib/public/trips"
import { isPublicTripToken } from "@/lib/public/token"

export const instant = false

export default async function DriverTripSignPage({
  params,
}: {
  params: Promise<{ accessToken: string; tripToken: string }>
}) {
  await connection()
  const { accessToken, tripToken } = await params

  if (!isDriverAccessToken(accessToken) || !isPublicTripToken(tripToken)) {
    return <InvalidTokenState />
  }

  const driver = await getDriverByAccessToken(accessToken)
  if (!driver) return <InvalidTokenState />

  const view = await getPublicTripByToken(tripToken)
  if (!view || view.trip.driver_id !== driver.id) {
    return (
      <main className="mx-auto max-w-md px-4 py-10">
        <p className="text-sm text-neutral-600">
          Este viaje no está asignado a tu usuario.{" "}
          <Link className="underline" href={`/chofer/${accessToken}`}>
            Volver a mis viajes
          </Link>
        </p>
      </main>
    )
  }

  const { trip, art, signedPdfUrl } = view

  if (trip.status === "cancelado") {
    return (
      <main className="mx-auto max-w-md px-4 py-6">
        <CancelledTripState />
        <BackLink accessToken={accessToken} />
      </main>
    )
  }

  if (trip.status === "firmado") {
    return (
      <main className="mx-auto max-w-md px-4 py-6 pb-10">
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
        <BackLink accessToken={accessToken} />
      </main>
    )
  }

  const canSign = trip.status === "pendiente" || trip.status === "asignado"
  if (!canSign) return <InvalidTokenState />

  const dualSignatures = (trip.trip_modality ?? "solo_ida") === "ida_retorno"
  const formatWhen = (iso: string) => formatArgentina(iso, argentinaIsoHasClock(iso))

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-6 pb-12">
      <div className="grid gap-1">
        <Link href={`/chofer/${accessToken}`} className="text-sm font-medium text-neutral-600 underline">
          ← Mis viajes
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
          {trip.patient_name}
        </h1>
        <p className="text-sm leading-6 text-neutral-600">
          {dualSignatures
            ? "Firmá ida y retorno. Al confirmar, el administrador ve los vouchers."
            : "Firmá el comprobante. Al confirmar, el administrador ve el voucher."}
        </p>
      </div>

      <ConfirmReceipt key={trip.trip_revision} driverAccess={accessToken} tripAccess={tripToken}
        revision={trip.trip_revision} receivedAt={trip.driver_received_at} />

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
          afterSignHref={`/chofer/${accessToken}`}
          outboundSummary={
            dualSignatures
              ? `${trip.origin_address} → ${trip.destination_address} · ${formatWhen(trip.scheduled_at)}`
              : null
          }
          returnSummary={
            dualSignatures
              ? `${trip.destination_address} → ${trip.origin_address} · ${formatWhen(
                  trip.return_at ?? trip.scheduled_at,
                )}`
              : null
          }
        />
      )}
    </main>
  )
}

function BackLink({ accessToken }: { accessToken: string }) {
  return (
    <p className="mt-6 text-center text-sm">
      <Link href={`/chofer/${accessToken}`} className="font-medium underline">
        Volver a mis viajes
      </Link>
    </p>
  )
}
