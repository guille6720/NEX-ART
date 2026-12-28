import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import {
  DEFAULT_COORDINATES_CONFIG,
  coordinatesConfigSchema,
  type CoordinatesConfig,
} from "@/lib/pdf/coordinates"
import { browserStorageUrl, STORAGE_BUCKETS } from "@/lib/storage"
import { isPublicTripToken } from "@/lib/public/token"
import type { Art, Trip } from "@/types/database"

export type PublicTripArt = {
  id: string
  name: string
  template_pdf_url: string | null
  coordinates_config: CoordinatesConfig
}

export type PublicTripView = {
  trip: Trip
  art: PublicTripArt
  signedPdfUrl: string | null
}

type TripWithArt = Trip & {
  arts:
    | Pick<Art, "id" | "name" | "template_pdf_url" | "coordinates_config">
    | Pick<Art, "id" | "name" | "template_pdf_url" | "coordinates_config">[]
    | null
}

export async function getPublicTripByToken(token: string): Promise<PublicTripView | null> {
  if (!isPublicTripToken(token)) return null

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

  if (error || !data) return null

  const row = data as unknown as TripWithArt
  const artRaw = Array.isArray(row.arts) ? row.arts[0] : row.arts
  if (!artRaw) return null

  const trip: Trip = {
    id: row.id,
    token: row.token,
    art_id: row.art_id,
    driver_id: row.driver_id,
    patient_name: row.patient_name,
    patient_dni: row.patient_dni,
    claim_number: row.claim_number ?? null,
    order_number: row.order_number ?? null,
    return_order_number: row.return_order_number ?? null,
    include_item: row.include_item ?? false,
    trip_modality: row.trip_modality ?? "solo_ida",
    origin_address: row.origin_address,
    destination_address: row.destination_address,
    intermediate_address: row.intermediate_address ?? null,
    scheduled_at: row.scheduled_at,
    return_at: row.return_at ?? null,
    status: row.status,
    trip_revision: row.trip_revision ?? 1,
    driver_received_at: row.driver_received_at ?? null,
    signer_name: row.signer_name,
    signer_dni: row.signer_dni,
    signer_relation: row.signer_relation,
    signed_at: row.signed_at,
    gps_coords: row.gps_coords,
    signed_pdf_url: row.signed_pdf_url,
    canal_ingreso: row.canal_ingreso,
    created_at: row.created_at,
  }

  const coordinates = parseCoordinates(artRaw.coordinates_config)
  const signedPdfUrl =
    trip.status === "firmado" && trip.signed_pdf_url
      ? await createSignedVoucherUrl(supabase, trip.signed_pdf_url)
      : null

  return {
    trip,
    art: {
      id: artRaw.id,
      name: artRaw.name,
      template_pdf_url: artRaw.template_pdf_url,
      coordinates_config: coordinates,
    },
    signedPdfUrl,
  }
}

export function parseCoordinates(value: unknown): CoordinatesConfig {
  const parsed = coordinatesConfigSchema.safeParse(value)
  if (!parsed.success) return DEFAULT_COORDINATES_CONFIG
  return {
    ...DEFAULT_COORDINATES_CONFIG,
    ...parsed.data,
    order_number: parsed.data.order_number ?? DEFAULT_COORDINATES_CONFIG.order_number,
    time: parsed.data.time ?? DEFAULT_COORDINATES_CONFIG.time,
    return_time: parsed.data.return_time ?? DEFAULT_COORDINATES_CONFIG.return_time,
    item: parsed.data.item ?? DEFAULT_COORDINATES_CONFIG.item,
    signer_dni: parsed.data.signer_dni ?? DEFAULT_COORDINATES_CONFIG.signer_dni,
    gps: parsed.data.gps ?? DEFAULT_COORDINATES_CONFIG.gps,
    section_offsets:
      parsed.data.section_offsets ?? DEFAULT_COORDINATES_CONFIG.section_offsets,
  }
}

async function createSignedVoucherUrl(
  supabase: ReturnType<typeof createAdminClient>,
  path: string,
) {
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKETS.vouchers)
    .createSignedUrl(path, 60 * 30)

  if (error) return null
  return browserStorageUrl(data.signedUrl)
}
