"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { tripFormSchema } from "@/lib/admin/schemas"
import { requireUser } from "@/lib/admin/session"
import { argentinaDateOrDateTimeToIso } from "@/lib/datetime"
import { needsScheduledReturn } from "@/lib/constants"
import { failure, fieldErrorsFromZod, type ActionResult } from "@/lib/admin/labels"
import type { Database } from "@/types/database"

export async function dismissEmailIntake(intakeId: string): Promise<ActionResult> {
  const { supabase } = await requireUser()
  if (!z.uuid().safeParse(intakeId).success) return failure("Correo inválido.")

  const { error } = await supabase
    .from("email_intakes")
    .update({ status: "ignorado" })
    .eq("id", intakeId)
    .in("status", ["revision", "error"])

  if (error) return failure(error.message)
  revalidatePath("/admin/email")
  return { ok: true, data: undefined }
}

export async function createTripFromEmailIntake(
  intakeId: string,
  formData: FormData,
): Promise<ActionResult<{ token: string; scheduled_at: string }>> {
  const { supabase } = await requireUser()
  if (!z.uuid().safeParse(intakeId).success) return failure("Correo inválido.")

  const { data: intake, error: intakeError } = await supabase
    .from("email_intakes")
    .select("*")
    .eq("id", intakeId)
    .maybeSingle()

  if (intakeError) return failure(intakeError.message)
  if (!intake) return failure("No encontramos el correo.")
  if (intake.trip_id) return failure("Este correo ya generó un traslado.")
  if (intake.status !== "revision" && intake.status !== "error") {
    return failure("Este correo ya no está en revisión.")
  }

  const parsed = tripFormSchema.safeParse({
    art_id: String(formData.get("art_id") ?? ""),
    driver_id: null,
    patient_name: String(formData.get("patient_name") ?? ""),
    patient_dni: String(formData.get("patient_dni") ?? ""),
    patient_phone: String(formData.get("patient_phone") ?? ""),
    claim_number: String(formData.get("claim_number") ?? ""),
    order_number: String(formData.get("order_number") ?? ""),
    return_order_number: String(formData.get("return_order_number") ?? ""),
    include_item: String(formData.get("include_item") ?? "0") === "1" ? "1" : "0",
    trip_modality: String(formData.get("trip_modality") ?? "solo_ida"),
    origin_address: String(formData.get("origin_address") ?? ""),
    destination_address: String(formData.get("destination_address") ?? ""),
    intermediate_address: String(formData.get("intermediate_address") ?? ""),
    scheduled_local: String(formData.get("scheduled_local") ?? ""),
    return_local: String(formData.get("return_local") ?? ""),
  })

  if (!parsed.success) {
    return failure("Revisá los datos del traslado.", fieldErrorsFromZod(parsed.error.issues))
  }

  const scheduledAt = argentinaDateOrDateTimeToIso(parsed.data.scheduled_local)
  if (!scheduledAt) return failure("La fecha de ida no es válida.")

  const modality = parsed.data.trip_modality
  if (modality === "ida_retorno_separado") {
    return failure("Usá la carga manual para crear dos traslados con firmas separadas.")
  }
  const needsReturn = needsScheduledReturn(modality)
  const parsedReturn = parsed.data.return_local.trim()
    ? argentinaDateOrDateTimeToIso(parsed.data.return_local)
    : null
  if (parsed.data.return_local.trim() && !parsedReturn) {
    return failure("La fecha de retorno no es válida.")
  }
  const returnAt = needsReturn ? parsedReturn ?? scheduledAt : null

  const tripInsert: Database["public"]["Tables"]["trips"]["Insert"] = {
    art_id: parsed.data.art_id,
    patient_name: parsed.data.patient_name,
    patient_dni: parsed.data.patient_dni.trim() || null,
    patient_phone: parsed.data.patient_phone.trim() || null,
    claim_number: parsed.data.claim_number.trim() || null,
    order_number: parsed.data.order_number.trim() || null,
    return_order_number:
      modality === "ida_retorno"
        ? parsed.data.return_order_number.trim() || parsed.data.order_number.trim() || null
        : null,
    include_item: parsed.data.include_item === "1",
    trip_modality: modality,
    origin_address: parsed.data.origin_address,
    destination_address: parsed.data.destination_address,
    intermediate_address:
      parsed.data.trip_modality === "viaje_intermedio"
        ? parsed.data.intermediate_address.trim() || null
        : null,
    scheduled_at: scheduledAt,
    return_at: returnAt,
    status: "pendiente",
    canal_ingreso: "email",
  }

  const { data: trip, error: tripError } = await supabase
    .from("trips")
    .insert(tripInsert)
    .select("id, token")
    .single()

  if (tripError || !trip) {
    return failure(tripError?.message ?? "No se pudo crear el traslado.")
  }

  const { error: updateError } = await supabase
    .from("email_intakes")
    .update({
      status: "procesado",
      art_id: parsed.data.art_id,
      trip_id: trip.id,
      issues: [],
      parsed_fields: {
        ...(intake.parsed_fields ?? {}),
        patient_name: parsed.data.patient_name,
        patient_dni: parsed.data.patient_dni,
        patient_phone: parsed.data.patient_phone,
        claim_number: parsed.data.claim_number,
        origin_address: parsed.data.origin_address,
        destination_address: parsed.data.destination_address,
        scheduled_at: scheduledAt,
      },
    })
    .eq("id", intakeId)

  if (updateError) {
    return failure(
      `El traslado se creó (${trip.token}), pero no se pudo cerrar la bandeja: ${updateError.message}`,
    )
  }

  revalidatePath("/admin/email")
  revalidatePath("/admin")
  return { ok: true, data: { token: trip.token, scheduled_at: scheduledAt } }
}
