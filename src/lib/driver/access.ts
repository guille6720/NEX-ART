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

export async function listDriverTrips(driverId: string) {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from("trips")
    .select(
      "id, token, patient_name, patient_dni, claim_number, order_number, return_order_number, trip_modality, origin_address, destination_address, scheduled_at, return_at, status, trip_revision, driver_received_at, signed_at, signed_pdf_url",
    )
    .eq("driver_id", driverId)
    .neq("status", "cancelado")
    .order("scheduled_at", { ascending: true })
    .limit(100)

  if (error) return [] as Trip[]
  return (data ?? []) as Trip[]
}
