"use server"

import { revalidatePath } from "next/cache"
import { driverSchema } from "@/lib/admin/schemas"
import { requireUser } from "@/lib/admin/session"
import { failure, fieldErrorsFromZod, type ActionResult } from "@/lib/admin/labels"

export async function saveDriver(input: unknown): Promise<ActionResult<{ id: string }>> {
  const { supabase } = await requireUser()
  const parsed = driverSchema.safeParse(input)
  if (!parsed.success) {
    return failure("Revisá los datos del chofer.", fieldErrorsFromZod(parsed.error.issues))
  }

  const payload = {
    name: parsed.data.name,
    type: parsed.data.type,
    phone: parsed.data.phone || null,
    active: parsed.data.active,
  }

  if (parsed.data.id) {
    const { error } = await supabase.from("drivers").update(payload).eq("id", parsed.data.id)
    if (error) return failure(error.message)
    revalidatePath("/admin/drivers")
    revalidatePath("/admin")
    return { ok: true, data: { id: parsed.data.id } }
  }

  const { data, error } = await supabase.from("drivers").insert(payload).select("id").single()
  if (error || !data) return failure(error?.message ?? "No se pudo crear el chofer.")
  revalidatePath("/admin/drivers")
  return { ok: true, data: { id: data.id } }
}
