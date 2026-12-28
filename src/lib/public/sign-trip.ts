import "server-only"
import { normalizeDni } from "@/lib/admin/normalize"
import { decodePngDataUrl, stampTripVoucher } from "@/lib/pdf/stamp"
import { formatGpsCoords, type SignTripBody } from "@/lib/public/sign-schema"
import { isPublicTripToken } from "@/lib/public/token"
import { parseCoordinates } from "@/lib/public/trips"
import { STORAGE_BUCKETS, voucherStoragePath } from "@/lib/storage"
import { createAdminClient } from "@/lib/supabase/admin"
import { assertPngMagic } from "@/lib/uploads"
import type { Art, Trip } from "@/types/database"

export type SignTripResult =
  | { ok: true; signedPdfPath: string }
  | { ok: false; status: number; error: string }

export async function signTripByToken(
  token: string,
  body: SignTripBody,
): Promise<SignTripResult> {
  if (!isPublicTripToken(token)) {
    return { ok: false, status: 404, error: "Comprobante no encontrado o enlace inválido." }
  }

  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from("trips")
    .select(
      `
      *,
      arts (
        id,
        name,
        template_pdf_url,
        coordinates_config
      )
    `,
    )
    .eq("token", token)
    .maybeSingle()

  if (error) {
    return { ok: false, status: 500, error: "No se pudo leer el traslado." }
  }
  if (!data) {
    return { ok: false, status: 404, error: "Comprobante no encontrado o enlace inválido." }
  }

  const artRaw = data.arts as
    | Pick<Art, "id" | "name" | "template_pdf_url" | "coordinates_config">
    | Pick<Art, "id" | "name" | "template_pdf_url" | "coordinates_config">[]
    | null
  const art = Array.isArray(artRaw) ? artRaw[0] : artRaw
  const trip = data as Trip & { company_id: string; arts: unknown }
  const revision = trip.trip_revision ?? 1
  if (body.trip_revision !== revision) {
    return { ok: false, status: 409, error: "El traslado cambió. Volvé a abrir el enlace antes de firmar." }
  }

  if (!art) {
    return { ok: false, status: 500, error: "El traslado no tiene una ART asociada." }
  }

  if (trip.status === "firmado") {
    return { ok: false, status: 409, error: "Este comprobante ya fue firmado." }
  }
  if (trip.status === "cancelado") {
    return { ok: false, status: 409, error: "Este traslado está cancelado y no se puede firmar." }
  }
  if (trip.status !== "pendiente" && trip.status !== "asignado") {
    return { ok: false, status: 409, error: "Este traslado no está disponible para firmar." }
  }

  const templatePath = art.template_pdf_url?.trim()
  if (!templatePath) {
    return {
      ok: false,
      status: 422,
      error: "La ART todavía no tiene una plantilla PDF cargada. Pedile al administrador que la suba.",
    }
  }

  const { data: templateFile, error: templateError } = await supabase.storage
    .from(STORAGE_BUCKETS.templates)
    .download(templatePath)

  if (templateError || !templateFile) {
    return {
      ok: false,
      status: 422,
      error: "No se pudo descargar la plantilla PDF de la ART.",
    }
  }

  const signedAt = new Date()
  const gpsCoords = formatGpsCoords(body.gps)
  const patientDni = normalizeDni(body.patient_dni)
  const signerDni =
    body.signer_relation === "familiar_acompanante"
      ? normalizeDni(body.signer_dni ?? "")
      : null
  const signerName = body.signer_name.trim()
  const coordinates = parseCoordinates(art.coordinates_config)

  // La cantidad de firmas la decide la modalidad guardada, no lo que mande el celular.
  const modality = trip.trip_modality ?? "solo_ida"
  const requiredSignatures: { name: string; dataUrl: string | null | undefined }[] = [
    { name: "La firma", dataUrl: body.signature_png },
  ]
  if (modality === "viaje_intermedio") {
    requiredSignatures.push({
      name: "La firma del tramo intermedio",
      dataUrl: body.signature_png_intermediate,
    })
  }
  if (modality === "viaje_intermedio" || modality === "ida_retorno") {
    requiredSignatures.push({ name: "La firma del retorno", dataUrl: body.signature_png_return })
  }

  const signaturePngs: Uint8Array[] = []
  for (const { name, dataUrl } of requiredSignatures) {
    if (!dataUrl) {
      return { ok: false, status: 400, error: `${name} falta. Volvé a abrir el enlace y firmá todos los tramos.` }
    }
    const png = decodePngDataUrl(dataUrl)
    if (png.byteLength < 80 || !assertPngMagic(png)) {
      return { ok: false, status: 400, error: `${name} está vacía o no es un PNG válido.` }
    }
    signaturePngs.push(png)
  }

  let stampedPdf: Uint8Array
  try {
    stampedPdf = await stampTripVoucher({
      templateBytes: new Uint8Array(await templateFile.arrayBuffer()),
      coordinates,
      patientName: trip.patient_name,
      patientDni,
      claimNumber: trip.claim_number ?? "",
      orderNumber: trip.order_number,
      returnOrderNumber: trip.return_order_number,
      includeItem: trip.include_item ?? false,
      tripModality: modality,
      originAddress: trip.origin_address,
      destinationAddress: trip.destination_address,
      intermediateAddress: trip.intermediate_address,
      scheduledAt: trip.scheduled_at,
      returnAt: trip.return_at,
      signerName,
      signerRelation: body.signer_relation,
      signerDni,
      signaturePngs,
    })
  } catch (stampError) {
    const message =
      stampError instanceof Error ? stampError.message : "No se pudo generar el PDF."
    return { ok: false, status: 500, error: message }
  }

  const signedPath = voucherStoragePath(trip.company_id, trip.art_id, trip.id, signedAt)
  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKETS.vouchers)
    .upload(signedPath, stampedPdf, {
      contentType: "application/pdf",
      upsert: false,
    })

  if (uploadError) {
    return {
      ok: false,
      status: 500,
      error: "No se pudo guardar el comprobante firmado.",
    }
  }

  const { data: updated, error: updateError } = await supabase
    .from("trips")
    .update({
      status: "firmado",
      patient_dni: patientDni,
      signer_name: signerName,
      signer_dni: signerDni,
      signer_relation: body.signer_relation,
      signed_at: signedAt.toISOString(),
      gps_coords: gpsCoords,
      signed_pdf_url: signedPath,
    })
    .eq("id", trip.id)
    .eq("trip_revision", revision)
    .in("status", ["pendiente", "asignado"])
    .select("id")
    .maybeSingle()

  if (updateError) {
    await supabase.storage.from(STORAGE_BUCKETS.vouchers).remove([signedPath])
    return {
      ok: false,
      status: 500,
      error: "No se pudo actualizar el traslado después de firmar.",
    }
  }

  if (!updated) {
    await supabase.storage.from(STORAGE_BUCKETS.vouchers).remove([signedPath])
    return {
      ok: false,
      status: 409,
      error: "Este comprobante ya no se puede firmar.",
    }
  }

  return { ok: true, signedPdfPath: signedPath }
}
