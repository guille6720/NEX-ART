"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { driverAppPath, isDriverAccessToken } from "@/lib/driver/token"
import { failure, type ActionResult } from "@/lib/admin/labels"
import { isPublicTripToken } from "@/lib/public/token"
import { createAdminClient } from "@/lib/supabase/admin"

export async function confirmReceipt(
  driverAccess: string,
  tripAccess: string,
  revision: number,
  _previous: ActionResult<string> | null,
): Promise<ActionResult<string>> {
  if (typeof driverAccess !== "string" || typeof tripAccess !== "string" ||
    !isDriverAccessToken(driverAccess) || !isPublicTripToken(tripAccess) ||
    !z.int32().positive().safeParse(revision).success) {
    return failure("El enlace del traslado no es válido.")
  }

  const { data, error } = await createAdminClient().rpc("confirm_driver_trip_receipt", {
    driver_access: driverAccess,
    trip_access: tripAccess,
    expected_revision: revision,
  })
  if (error) return failure("No se pudo confirmar la recepción. Volvé a intentar.")
  if (!data) return failure("El traslado cambió o ya no está asignado. Actualizá Mis viajes.")

  const driverPath = driverAppPath(driverAccess)
  revalidatePath("/admin")
  revalidatePath(driverPath)
  revalidatePath(`${driverPath}/viaje/${tripAccess}`)
  return { ok: true, data }
}
