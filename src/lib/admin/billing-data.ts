import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"
import {
  BILLING_EXPORT_LIMIT,
  BILLING_PAGE_SIZE,
  type BillingFilters,
} from "@/lib/admin/billing"
import { argentinaDayEndIso, argentinaDayStartIso } from "@/lib/datetime"
import { browserStorageUrl, STORAGE_BUCKETS } from "@/lib/storage"
import type { Database, Trip } from "@/types/database"

type AdminDb = SupabaseClient<Database>

export type BillingTripRow = Trip & {
  arts: { id: string; name: string } | { id: string; name: string }[] | null
}

export type BillingTrip = Trip & {
  art_name: string
}

const TRIP_ART_SELECT = `
  *,
  arts (
    id,
    name
  )
`

function mapTrip(row: BillingTripRow): BillingTrip {
  const art = Array.isArray(row.arts) ? row.arts[0] : row.arts
  return {
    id: row.id,
    token: row.token,
    art_id: row.art_id,
    driver_id: row.driver_id,
    patient_name: row.patient_name,
    patient_dni: row.patient_dni,
    patient_phone: row.patient_phone,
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
    trip_revision: row.trip_revision,
    driver_received_at: row.driver_received_at,
    signer_name: row.signer_name,
    signer_dni: row.signer_dni,
    signer_relation: row.signer_relation,
    signed_at: row.signed_at,
    gps_coords: row.gps_coords,
    signed_pdf_url: row.signed_pdf_url,
    canal_ingreso: row.canal_ingreso,
    created_at: row.created_at,
    art_name: art?.name ?? "ART",
  }
}

function signedPeriodBounds(filters: BillingFilters) {
  return {
    fromIso: argentinaDayStartIso(filters.from),
    toIso: argentinaDayEndIso(filters.to),
  }
}

export async function listSignedTripsForBilling(
  supabase: AdminDb,
  filters: BillingFilters,
  options?: { page?: number; limit?: number },
) {
  const page = options?.page ?? filters.page
  const limit = options?.limit ?? BILLING_PAGE_SIZE
  const fromIndex = (page - 1) * limit
  const { fromIso, toIso } = signedPeriodBounds(filters)

  let query = supabase
    .from("trips")
    .select(TRIP_ART_SELECT, { count: "exact" })
    .eq("status", "firmado")
    .not("signed_pdf_url", "is", null)
    .order("signed_at", { ascending: false })

  if (filters.artId) query = query.eq("art_id", filters.artId)
  if (filters.q) {
    const term = filters.q
    query = query.or(
      `patient_name.ilike.%${term}%,patient_dni.ilike.%${term}%,claim_number.ilike.%${term}%`,
    )
  }
  if (fromIso) query = query.gte("signed_at", fromIso)
  if (toIso) query = query.lte("signed_at", toIso)

  const { data, error, count } = await query.range(fromIndex, fromIndex + limit - 1)
  if (error) {
    return { trips: [] as BillingTrip[], count: 0, error: error.message }
  }

  return {
    trips: ((data ?? []) as unknown as BillingTripRow[]).map(mapTrip),
    count: count ?? 0,
    error: null as string | null,
  }
}

export async function listAllSignedTripsForExport(
  supabase: AdminDb,
  filters: BillingFilters,
) {
  const { fromIso, toIso } = signedPeriodBounds(filters)

  let query = supabase
    .from("trips")
    .select(TRIP_ART_SELECT)
    .eq("status", "firmado")
    .not("signed_pdf_url", "is", null)
    .order("signed_at", { ascending: true })
    .limit(BILLING_EXPORT_LIMIT + 1)

  if (filters.artId) query = query.eq("art_id", filters.artId)
  if (filters.q) {
    const term = filters.q
    query = query.or(
      `patient_name.ilike.%${term}%,patient_dni.ilike.%${term}%,claim_number.ilike.%${term}%`,
    )
  }
  if (fromIso) query = query.gte("signed_at", fromIso)
  if (toIso) query = query.lte("signed_at", toIso)

  const { data, error } = await query
  if (error) {
    return { trips: [] as BillingTrip[], truncated: false, error: error.message }
  }

  const rows = (data ?? []) as unknown as BillingTripRow[]
  const truncated = rows.length > BILLING_EXPORT_LIMIT
  return {
    trips: rows.slice(0, BILLING_EXPORT_LIMIT).map(mapTrip),
    truncated,
    error: null as string | null,
  }
}

export async function countOpenTripsInPeriod(
  supabase: AdminDb,
  filters: BillingFilters,
) {
  let query = supabase
    .from("trips")
    .select("id", { count: "exact", head: true })
    .in("status", ["pendiente", "asignado"])

  if (filters.artId) query = query.eq("art_id", filters.artId)

  const fromIso = argentinaDayStartIso(filters.from)
  const toIso = argentinaDayEndIso(filters.to)
  if (fromIso) query = query.gte("scheduled_at", fromIso)
  if (toIso) query = query.lte("scheduled_at", toIso)

  const { count, error } = await query
  if (error) return { count: 0, error: error.message }
  return { count: count ?? 0, error: null as string | null }
}

export function summarizeByArt(trips: BillingTrip[]) {
  const map = new Map<string, { artId: string; artName: string; count: number }>()
  for (const trip of trips) {
    const current = map.get(trip.art_id)
    if (current) {
      current.count += 1
      continue
    }
    map.set(trip.art_id, {
      artId: trip.art_id,
      artName: trip.art_name,
      count: 1,
    })
  }
  return [...map.values()].sort((a, b) => a.artName.localeCompare(b.artName, "es"))
}

export async function createSignedVoucherUrls(
  supabase: AdminDb,
  trips: BillingTrip[],
) {
  const entries = await Promise.all(
    trips.map(async (trip) => {
      if (!trip.signed_pdf_url) return [trip.id, null] as const
      const { data, error } = await supabase.storage
        .from(STORAGE_BUCKETS.vouchers)
        .createSignedUrl(trip.signed_pdf_url, 60 * 20)
      if (error) return [trip.id, null] as const
      return [trip.id, browserStorageUrl(data.signedUrl)] as const
    }),
  )

  return new Map(entries)
}
