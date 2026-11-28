"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { importTripsSchema, tripFormSchema } from "@/lib/admin/schemas"
import { requireUser } from "@/lib/admin/session"
import { argentinaLocalInputToIso } from "@/lib/datetime"
import { failure, fieldErrorsFromZod, type ActionResult } from "@/lib/admin/labels"
import type { Database } from "@/types/database"

type TripInsert = Database["public"]["Tables"]["trips"]["Insert"]

export type CreatedTripLink = {
  token: string
  patient_name: string
  claim_number: string
}

export async function createTrip(
  _previous: ActionResult<CreatedTripLink> | null,
  formData: FormData,
): Promise<ActionResult<CreatedTripLink> | null> {
  const { supabase } = await requireUser()
  const driverId = String(formData.get("driver_id") ?? "").trim()
  const parsed = tripFormSchema.safeParse({
    art_id: String(formData.get("art_id") ?? ""),
    driver_id: driverId || null,
    patient_name: String(formData.get("patient_name") ?? ""),
    patient_dni: String(formData.get("patient_dni") ?? ""),
    claim_number: String(formData.get("claim_number") ?? ""),
    origin_address: String(formData.get("origin_address") ?? ""),
    destination_address: String(formData.get("destination_address") ?? ""),
    scheduled_local: String(formData.get("scheduled_local") ?? ""),
  })

  if (!parsed.success) {
    return failure("Revisá el formulario.", fieldErrorsFromZod(parsed.error.issues))
  }

  const scheduledAt = argentinaLocalInputToIso(parsed.data.scheduled_local)
  if (!scheduledAt) return failure("La fecha del traslado no es válida.")

  const driverError = await assertActiveDriver(supabase, parsed.data.driver_id)
  if (driverError) return failure(driverError)

  const { data, error } = await supabase
    .from("trips")
    .insert(tripPayload(parsed.data, scheduledAt, "web"))
    .select("token, patient_name, claim_number")
    .single()

  if (error || !data) return failure(error?.message ?? "No se pudo crear el traslado.")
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
          claim_number: row.claim_number,
          origin_address: row.origin_address,
          destination_address: row.destination_address,
        },
        row.scheduled_at,
        "excel",
      ),
    }))

    const { data, error } = await supabase
      .from("trips")
      .insert(payload.map((item) => item.trip))
      .select("token, patient_name, claim_number")

    if (!error && data) {
      created.push(...data)
      continue
    }

    for (const item of payload) {
      const single = await supabase
        .from("trips")
        .insert(item.trip)
        .select("token, patient_name, claim_number")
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
    claim_number: string
    origin_address: string
    destination_address: string
  },
  scheduledAt: string,
  channel: "web" | "excel",
): TripInsert {
  return {
    art_id: input.art_id,
    driver_id: input.driver_id,
    patient_name: input.patient_name,
    patient_dni: input.patient_dni,
    claim_number: input.claim_number,
    origin_address: input.origin_address,
    destination_address: input.destination_address,
    scheduled_at: scheduledAt,
    status: input.driver_id ? "asignado" : "pendiente",
    canal_ingreso: channel,
  }
}
