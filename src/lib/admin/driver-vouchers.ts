import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"
import {
  argentinaDayEndIso,
  argentinaDayStartIso,
  argentinaIsoHasClock,
  formatArgentina,
} from "@/lib/datetime"
import { browserStorageUrl, STORAGE_BUCKETS } from "@/lib/storage"
import type { Database, Trip } from "@/types/database"

type AdminDb = SupabaseClient<Database>

export type DriverFolder = {
  id: string
  name: string
  active: boolean
  signedCount: number
}

export type DriverVoucherTrip = Pick<
  Trip,
  | "id"
  | "patient_name"
  | "patient_dni"
  | "claim_number"
  | "order_number"
  | "trip_modality"
  | "origin_address"
  | "destination_address"
  | "scheduled_at"
  | "signed_at"
  | "signed_pdf_url"
  | "art_id"
> & {
  art_name: string
}

export async function listDriverFolders(supabase: AdminDb) {
  const [{ data: drivers, error: driversError }, { data: signed, error: signedError }] =
    await Promise.all([
      supabase
        .from("drivers")
        .select("id, name, active")
        .order("active", { ascending: false })
        .order("name"),
      supabase
        .from("trips")
        .select("driver_id")
        .eq("status", "firmado")
        .not("signed_pdf_url", "is", null)
        .not("driver_id", "is", null),
    ])

  if (driversError) return { folders: [] as DriverFolder[], error: driversError.message }
  if (signedError) return { folders: [] as DriverFolder[], error: signedError.message }

  const counts = new Map<string, number>()
  for (const row of signed ?? []) {
    if (!row.driver_id) continue
    counts.set(row.driver_id, (counts.get(row.driver_id) ?? 0) + 1)
  }

  const folders = (drivers ?? []).map((driver) => ({
    id: driver.id,
    name: driver.name,
    active: driver.active,
    signedCount: counts.get(driver.id) ?? 0,
  }))

  return { folders, error: null as string | null }
}

export async function listSignedTripsForDriver(
  supabase: AdminDb,
  driverId: string,
  options?: { from?: string; to?: string; page?: number },
) {
  const pageSize = 50
  const offset = ((options?.page ?? 1) - 1) * pageSize
  let query = supabase
    .from("trips")
    .select(
      `
      id,
      patient_name,
      patient_dni,
      claim_number,
      order_number,
      trip_modality,
      origin_address,
      destination_address,
      scheduled_at,
      signed_at,
      signed_pdf_url,
      art_id,
      arts ( id, name )
    `,
    )
    .eq("driver_id", driverId)
    .eq("status", "firmado")
    .not("signed_pdf_url", "is", null)
    .order("signed_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + pageSize)

  const fromIso = options?.from ? argentinaDayStartIso(options.from) : null
  const toIso = options?.to ? argentinaDayEndIso(options.to) : null
  if (fromIso) query = query.gte("signed_at", fromIso)
  if (toIso) query = query.lte("signed_at", toIso)

  const { data, error } = await query
  if (error) return { trips: [] as DriverVoucherTrip[], hasNextPage: false, error: error.message }

  const rows = data ?? []
  const trips: DriverVoucherTrip[] = rows.slice(0, pageSize).map((row) => {
    const art = Array.isArray(row.arts) ? row.arts[0] : row.arts
    return {
      id: row.id,
      patient_name: row.patient_name,
      patient_dni: row.patient_dni,
      claim_number: row.claim_number,
      order_number: row.order_number,
      trip_modality: row.trip_modality,
      origin_address: row.origin_address,
      destination_address: row.destination_address,
      scheduled_at: row.scheduled_at,
      signed_at: row.signed_at,
      signed_pdf_url: row.signed_pdf_url,
      art_id: row.art_id,
      art_name: art?.name ?? "ART",
    }
  })

  return { trips, hasNextPage: rows.length > pageSize, error: null as string | null }
}

export async function createDriverVoucherUrls(
  supabase: AdminDb,
  trips: DriverVoucherTrip[],
) {
  const entries = await Promise.all(
    trips.map(async (trip) => {
      if (!trip.signed_pdf_url) return [trip.id, null] as const
      const { data, error } = await supabase.storage
        .from(STORAGE_BUCKETS.vouchers)
        .createSignedUrl(trip.signed_pdf_url, 60 * 30)
      if (error) return [trip.id, null] as const
      return [trip.id, browserStorageUrl(data.signedUrl)] as const
    }),
  )
  return new Map(entries)
}

/** Nombre de archivo visible: "PACIENTE - 30-11-2026.pdf" */
export function voucherFileName(trip: Pick<DriverVoucherTrip, "patient_name" | "signed_at" | "scheduled_at">) {
  const when = trip.signed_at || trip.scheduled_at
  const dateLabel = when
    ? formatArgentina(when, argentinaIsoHasClock(when)).replace(/[\\/:*?"<>|]/g, "-")
    : "sin-fecha"
  const patient = trip.patient_name
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[\\/:*?"<>|]/g, "-")
    .slice(0, 80)
  return `${patient || "Paciente"} - ${dateLabel}.pdf`
}
