"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { importTripsSchema, tripFormSchema } from "@/lib/admin/schemas"
import { requireUser } from "@/lib/admin/session"
import { argentinaDateOrDateTimeToIso } from "@/lib/datetime"
import { needsScheduledReturn } from "@/lib/constants"
import { parseTripText } from "@/lib/admin/parse-trip-text"
import { resolveArtFromEmail } from "@/lib/email/resolve-art"
import { failure, fieldErrorsFromZod, type ActionResult } from "@/lib/admin/labels"
import type { Database, TripModality } from "@/types/database"

type TripInsert = Database["public"]["Tables"]["trips"]["Insert"]

export type CreatedTripLink = {
  token: string
  patient_name: string
  claim_number: string | null
  scheduled_at: string
}

type CreatedManualTrip = CreatedTripLink & { trip_modality: TripModality }

export async function createTrip(
  _previous: ActionResult<CreatedManualTrip[]> | null,
  formData: FormData,
): Promise<ActionResult<CreatedManualTrip[]> | null> {
  const { supabase } = await requireUser()
  const rawText = String(formData.get("trip_text") ?? "").slice(0, 12_000)
  const { artName, artCuit, multiplePatients } = parseTripText(rawText)
  if (multiplePatients) {
    return failure("Se encontraron datos de más de un paciente.", {
      trip_text: "Pegá los datos de un solo paciente por traslado.",
    })
  }
  const { data: arts, error: artError } = await supabase
    .from("arts")
    .select("id, name, cuit, inbound_emails, template_pdf_url")
  if (artError) return failure("No se pudieron consultar las plantillas de las ART.")
  if (!arts?.length) return failure("Cargá una ART con su plantilla PDF para generar el voucher.")

  const artIdHint = String(formData.get("art_id") ?? "").trim()
  const selectedArt = arts.find((candidate) => candidate.id === artIdHint) ?? null
  const { art: matchedArt } = resolveArtFromEmail({
    arts,
    artIdHint: selectedArt?.id ?? null,
    artNameHint: artName,
    artCuitHint: artCuit,
    fromEmail: null,
    subject: null,
    bodyText: rawText,
  })
  const art = selectedArt
    ?? (matchedArt ? arts.find((candidate) => candidate.id === matchedArt.id) : null)
    ?? (arts.length === 1 ? arts[0] : null)
  if (!art) {
    return failure("Elegí una ART o agregá «ART: nombre» en el texto.", {
      art_id: "Seleccioná la ART del traslado.",
    })
  }
  if (!art.template_pdf_url) return failure("La ART elegida todavía necesita una plantilla PDF.")

  const driverIdRaw = String(formData.get("driver_id") ?? "").trim()
  const driverId = driverIdRaw && z.uuid().safeParse(driverIdRaw).success ? driverIdRaw : null
  if (driverId) {
    const driverError = await assertActiveDriver(supabase, driverId)
    if (driverError) return failure(driverError)
  }

  const parsed = tripFormSchema.safeParse({
    art_id: art.id,
    driver_id: driverId,
    patient_name: String(formData.get("patient_name") ?? ""),
    patient_dni: String(formData.get("patient_dni") ?? ""),
    claim_number: String(formData.get("claim_number") ?? ""),
    order_number: String(formData.get("order_number") ?? ""),
    return_order_number: String(formData.get("return_order_number") ?? ""),
    include_item: String(formData.get("include_item") ?? "0") === "1" ? "1" : "0",
    trip_modality: String(formData.get("trip_modality") ?? ""),
    origin_address: String(formData.get("origin_address") ?? ""),
    destination_address: String(formData.get("destination_address") ?? ""),
    intermediate_address: String(formData.get("intermediate_address") ?? ""),
    scheduled_local: String(formData.get("scheduled_local") ?? ""),
    return_local: String(formData.get("return_local") ?? ""),
  })

  if (!parsed.success) {
    return failure("Revisá el formulario.", fieldErrorsFromZod(parsed.error.issues))
  }

  const scheduledAt = argentinaDateOrDateTimeToIso(parsed.data.scheduled_local)
  if (!scheduledAt) return failure("La fecha de traslado no es válida.")

  const modality = parsed.data.trip_modality
  const returnAt = parsed.data.return_local.trim()
    ? argentinaDateOrDateTimeToIso(parsed.data.return_local)
    : null
  if (parsed.data.return_local.trim() && !returnAt) {
    return failure("La fecha de retorno no es válida.")
  }
  if (modality === "ida_retorno_separado" && !returnAt) {
    return failure("Para firmas separadas hace falta la fecha/hora de retorno.")
  }

  const outboundOrder = parsed.data.order_number.trim()
  const returnOrder = parsed.data.return_order_number.trim() || outboundOrder

  let records: TripInsert[]
  if (modality === "ida_retorno_separado") {
    records = [
      tripPayload(
        { ...parsed.data, order_number: outboundOrder, return_order_number: "", trip_modality: "solo_ida" },
        scheduledAt,
        null,
        "web",
      ),
      tripPayload(
        {
          ...parsed.data,
          order_number: returnOrder,
          return_order_number: "",
          trip_modality: "solo_retorno",
          origin_address: parsed.data.destination_address,
          destination_address: parsed.data.origin_address,
        },
        returnAt!,
        null,
        "web",
      ),
    ]
  } else {
    records = [
      tripPayload(
        {
          ...parsed.data,
          order_number: outboundOrder,
          return_order_number: modality === "ida_retorno" ? returnOrder : "",
          trip_modality: modality,
        },
        scheduledAt,
        needsScheduledReturn(modality) ? returnAt ?? scheduledAt : null,
        "web",
      ),
    ]
  }

  const { data, error } = await supabase
    .from("trips")
    .insert(records)
    .select("token, patient_name, claim_number, trip_modality, scheduled_at")

  if (error || !data?.length) return failure(error?.message ?? "No se pudo crear el traslado.")
  revalidatePath("/admin")
  return { ok: true, data }
}

export async function importTrips(input: unknown): Promise<
  ActionResult<{
    created: CreatedTripLink[]
    failed: { row: number; error: string }[]
  }>
> {
  const { supabase } = await requireUser()
  const parsed = importTripsSchema.safeParse(input)
  if (!parsed.success) {
    return failure(parsed.error.issues[0]?.message ?? "La planilla no es válida.")
  }

  const driverError = await assertActiveDriver(supabase, parsed.data.driver_id)
  if (driverError) return failure(driverError)

  const { data: art, error: artError } = await supabase
    .from("arts")
    .select("id")
    .eq("id", parsed.data.art_id)
    .maybeSingle()

  if (artError) return failure(artError.message)
  if (!art) return failure("No encontramos la ART seleccionada.")

  const created: CreatedTripLink[] = []
  const failed: { row: number; error: string }[] = []
  const chunkSize = 100

  for (let index = 0; index < parsed.data.rows.length; index += chunkSize) {
    const chunk = parsed.data.rows.slice(index, index + chunkSize)
    const payload = chunk.map((row) => ({
      spreadsheetRow: row.row,
      trip: tripPayload(
        {
          art_id: parsed.data.art_id,
          driver_id: parsed.data.driver_id,
          patient_name: row.patient_name,
          patient_dni: row.patient_dni,
          claim_number: row.claim_number ?? "",
          order_number: row.order_number ?? "",
          include_item: "0",
          trip_modality: row.trip_modality ?? "solo_ida",
          origin_address: row.origin_address,
          destination_address: row.destination_address,
          intermediate_address: "",
        },
        row.scheduled_at,
        null,
        "excel",
      ),
    }))

    const { data, error } = await supabase
      .from("trips")
      .insert(payload.map((item) => item.trip))
      .select("token, patient_name, claim_number, scheduled_at")

    if (!error && data) {
      created.push(...data)
      continue
    }

    for (const item of payload) {
      const single = await supabase
        .from("trips")
        .insert(item.trip)
        .select("token, patient_name, claim_number, scheduled_at")
        .single()

      if (single.error || !single.data) {
        failed.push({
          row: item.spreadsheetRow,
          error: single.error?.message ?? "No se pudo crear.",
        })
      } else {
        created.push(single.data)
      }
    }
  }

  revalidatePath("/admin")

  if (created.length === 0) {
    return failure("No se importó ningún traslado.", {
      rows: failed.map((item) => `Fila ${item.row}: ${item.error}`).join(" "),
    })
  }

  return { ok: true, data: { created, failed } }
}

export async function assignDriver(tripId: string, driverId: string | null): Promise<ActionResult> {
  const { supabase } = await requireUser()
  if (!z.uuid().safeParse(tripId).success) return failure("Traslado inválido.")
  if (driverId && !z.uuid().safeParse(driverId).success) return failure("Chofer inválido.")

  const { data: trip, error: tripError } = await supabase
    .from("trips")
    .select("status")
    .eq("id", tripId)
    .maybeSingle()

  if (tripError) return failure(tripError.message)
  if (!trip) return failure("No encontramos el traslado.")
  if (trip.status === "firmado" || trip.status === "cancelado") {
    return failure("Este traslado ya no se puede reasignar.")
  }

  const driverError = await assertActiveDriver(supabase, driverId)
  if (driverError) return failure(driverError)

  const { error } = await supabase
    .from("trips")
    .update({
      driver_id: driverId,
      status: driverId ? "asignado" : "pendiente",
    })
    .eq("id", tripId)

  if (error) return failure(error.message)
  revalidatePath("/admin")
  return { ok: true, data: undefined }
}

async function assertActiveDriver(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  driverId: string | null,
) {
  if (!driverId) return null
  const { data, error } = await supabase
    .from("drivers")
    .select("id, active")
    .eq("id", driverId)
    .maybeSingle()

  if (error) return error.message
  if (!data || !data.active) return "El chofer elegido no está activo."
  return null
}

function tripPayload(
  input: {
    art_id: string
    driver_id: string | null
    patient_name: string
    patient_dni: string
    claim_number?: string
    order_number?: string
    return_order_number?: string
    include_item?: "0" | "1"
    trip_modality: TripModality
    origin_address: string
    destination_address: string
    intermediate_address?: string
  },
  scheduledAt: string,
  returnAt: string | null,
  channel: "web" | "excel",
): TripInsert {
  const claim = (input.claim_number ?? "").trim()
  const order = (input.order_number ?? "").trim()
  const returnOrder = (input.return_order_number ?? "").trim()
  return {
    art_id: input.art_id,
    driver_id: input.driver_id,
    patient_name: input.patient_name,
    patient_dni: input.patient_dni.trim() || null,
    claim_number: claim || null,
    order_number: order || null,
    return_order_number:
      input.trip_modality === "ida_retorno" ? returnOrder || order || null : null,
    include_item: input.include_item === "1",
    trip_modality: input.trip_modality,
    origin_address: input.origin_address,
    destination_address: input.destination_address,
    intermediate_address:
      input.trip_modality === "viaje_intermedio"
        ? (input.intermediate_address ?? "").trim() || null
        : null,
    scheduled_at: scheduledAt,
    return_at: returnAt,
    status: input.driver_id ? "asignado" : "pendiente",
    canal_ingreso: channel,
  }
}
