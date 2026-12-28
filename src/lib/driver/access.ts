import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import { isDriverAccessToken } from "@/lib/driver/token"
import type { Driver, Trip } from "@/types/database"

export { isDriverAccessToken, newDriverAccessToken, driverAppPath } from "@/lib/driver/token"

export async function getDriverByAccessToken(token: string) {
  if (!isDriverAccessToken(token)) return null
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from("drivers")
    .select("id, name, type, phone, active, access_token")
    .eq("access_token", token)
    .eq("active", true)
    .maybeSingle()

  if (error || !data) return null
  return data as Driver
}

const DRIVER_TRIP_FIELDS =
  "id, token, patient_name, patient_dni, patient_phone, claim_number, order_number, return_order_number, trip_modality, origin_address, destination_address, scheduled_at, return_at, status, trip_revision, driver_received_at, signed_at, signed_pdf_url"

const RECENT_SIGNED_LIMIT = 100

/** Los pendientes se piden aparte para que los firmados no los dejen fuera del límite. */
export async function listDriverTrips(driverId: string) {
  const supabase = createAdminClient()
  const [pending, done] = await Promise.all([
    supabase
      .from("trips")
      .select(DRIVER_TRIP_FIELDS)
      .eq("driver_id", driverId)
      .in("status", ["pendiente", "asignado"])
      .order("scheduled_at", { ascending: true }),
    supabase
      .from("trips")
      .select(DRIVER_TRIP_FIELDS)
      .eq("driver_id", driverId)
      .eq("status", "firmado")
      .order("signed_at", { ascending: false })
      .limit(RECENT_SIGNED_LIMIT),
  ])

  return {
    pending: (pending.data ?? []) as Trip[],
    done: (done.data ?? []) as Trip[],
  }
}
