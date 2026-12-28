import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import { normalizeEmailPayload } from "@/lib/email/normalize"
import { missingTripIssues, parseTripFieldsFromEmail } from "@/lib/email/parse"
import { resolveArtFromEmail, type ArtMatchCandidate } from "@/lib/email/resolve-art"
import type { EmailWebhookInput } from "@/lib/email/schema"
import type { Database } from "@/types/database"
import { LEGACY_COMPANY_ID } from "@/lib/constants"

type EmailIntakeRow = Database["public"]["Tables"]["email_intakes"]["Row"]

export type ProcessEmailResult =
  | {
      ok: true
      duplicate: boolean
      status: EmailIntakeRow["status"]
      intake_id: string
      trip_id: string | null
      trip_token: string | null
      issues: string[]
    }
  | { ok: false; status: number; error: string }

export async function processInboundEmail(
  input: EmailWebhookInput,
  rawPayload: unknown,
): Promise<ProcessEmailResult> {
  const payload = normalizeEmailPayload(input)
  const supabase = createAdminClient()
  // The existing inbound endpoint uses the legacy company's webhook secret.
  // A sender or a payload hint cannot select the destination company.
  const companyId = LEGACY_COMPANY_ID

  const { data: existing, error: existingError } = await supabase
    .from("email_intakes")
    .select("id, status, trip_id, issues")
    .eq("company_id", companyId)
    .eq("idempotency_key", payload.idempotencyKey)
    .maybeSingle()

  if (existingError) {
    return { ok: false, status: 500, error: existingError.message }
  }

  if (existing) {
    let tripToken: string | null = null
    if (existing.trip_id) {
      const { data: trip } = await supabase
        .from("trips")
        .select("token")
        .eq("company_id", companyId)
        .eq("id", existing.trip_id)
        .maybeSingle()
      tripToken = trip?.token ?? null
    }

    return {
      ok: true,
      duplicate: true,
      status: existing.status,
      intake_id: existing.id,
      trip_id: existing.trip_id,
      trip_token: tripToken,
      issues: existing.issues ?? [],
    }
  }

  const { data: artsData, error: artsError } = await supabase
    .from("arts")
    .select("id, name, cuit, inbound_emails")
    .eq("company_id", companyId)

  if (artsError) {
    return { ok: false, status: 500, error: artsError.message }
  }

  const arts = (artsData ?? []) as ArtMatchCandidate[]
  const parsed = parseTripFieldsFromEmail({
    subject: payload.subject,
    bodyText: payload.bodyText,
  })
  const resolved = resolveArtFromEmail({
    arts,
    fromEmail: payload.fromEmail,
    artIdHint: payload.artIdHint,
    artNameHint: parsed.art_name_hint,
    artCuitHint: parsed.art_cuit_hint,
    subject: payload.subject,
    bodyText: payload.bodyText,
  })

  const artId = resolved.art?.id ?? null
  const issues = missingTripIssues(parsed, artId)

  if (issues.length > 0) {
    const { data: intake, error } = await supabase
      .from("email_intakes")
      .insert({
        company_id: companyId,
        idempotency_key: payload.idempotencyKey,
        message_id: payload.messageId,
        from_email: payload.fromEmail,
        from_name: payload.fromName,
        subject: payload.subject,
        body_text: payload.bodyText,
        body_html: payload.bodyHtml,
        received_at: payload.receivedAt,
        status: "revision",
        parsed_fields: parsed,
        issues,
        art_id: artId,
        trip_id: null,
        raw_payload: rawPayload as Database["public"]["Tables"]["email_intakes"]["Insert"]["raw_payload"],
      })
      .select("id, status, trip_id, issues")
      .single()

    if (error || !intake) {
      return { ok: false, status: 500, error: error?.message ?? "No se pudo guardar el correo." }
    }

    return {
      ok: true,
      duplicate: false,
      status: intake.status,
      intake_id: intake.id,
      trip_id: null,
      trip_token: null,
      issues: intake.issues ?? issues,
    }
  }

  const tripInsert: Database["public"]["Tables"]["trips"]["Insert"] = {
    company_id: companyId,
    art_id: artId!,
    patient_name: parsed.patient_name!,
    patient_dni: parsed.patient_dni?.trim() || null,
    patient_phone: parsed.patient_phone,
    claim_number: parsed.claim_number?.trim() || null,
    order_number: null,
    include_item: false,
    trip_modality: "solo_ida",
    origin_address: parsed.origin_address!,
    destination_address: parsed.destination_address!,
    intermediate_address: null,
    scheduled_at: parsed.scheduled_at!,
    return_at: null,
    status: "pendiente",
    canal_ingreso: "email",
  }

  const { data: trip, error: tripError } = await supabase
    .from("trips")
    .insert(tripInsert)
    .select("id, token")
    .single()

  if (tripError || !trip) {
    const { data: intake, error } = await supabase
      .from("email_intakes")
      .insert({
        company_id: companyId,
        idempotency_key: payload.idempotencyKey,
        message_id: payload.messageId,
        from_email: payload.fromEmail,
        from_name: payload.fromName,
        subject: payload.subject,
        body_text: payload.bodyText,
        body_html: payload.bodyHtml,
        received_at: payload.receivedAt,
        status: "error",
        parsed_fields: parsed,
        issues: [tripError?.message ?? "No se pudo crear el traslado."],
        art_id: artId,
        trip_id: null,
        raw_payload: rawPayload as Database["public"]["Tables"]["email_intakes"]["Insert"]["raw_payload"],
      })
      .select("id, status, trip_id, issues")
      .single()

    if (error || !intake) {
      return {
        ok: false,
        status: 500,
        error: tripError?.message ?? error?.message ?? "No se pudo procesar el correo.",
      }
    }

    return {
      ok: true,
      duplicate: false,
      status: intake.status,
      intake_id: intake.id,
      trip_id: null,
      trip_token: null,
      issues: intake.issues ?? [],
    }
  }

  const { data: intake, error: intakeError } = await supabase
    .from("email_intakes")
    .insert({
      company_id: companyId,
      idempotency_key: payload.idempotencyKey,
      message_id: payload.messageId,
      from_email: payload.fromEmail,
      from_name: payload.fromName,
      subject: payload.subject,
      body_text: payload.bodyText,
      body_html: payload.bodyHtml,
      received_at: payload.receivedAt,
      status: "procesado",
      parsed_fields: {
        ...parsed,
        art_resolution: resolved.confidence,
      },
      issues: [],
      art_id: artId,
      trip_id: trip.id,
      raw_payload: rawPayload as Database["public"]["Tables"]["email_intakes"]["Insert"]["raw_payload"],
    })
    .select("id, status, trip_id, issues")
    .single()

  if (intakeError || !intake) {
    return {
      ok: false,
      status: 500,
      error:
        intakeError?.message ??
        "El traslado se creó, pero no se pudo registrar la traza del correo.",
    }
  }

  return {
    ok: true,
    duplicate: false,
    status: intake.status,
    intake_id: intake.id,
    trip_id: trip.id,
    trip_token: trip.token,
    issues: [],
  }
}
