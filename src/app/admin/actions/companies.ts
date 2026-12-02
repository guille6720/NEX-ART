"use server"

import { z } from "zod"
import { failure, type ActionResult } from "@/lib/admin/labels"
import { requireUser } from "@/lib/admin/session"
import { canProvisionCompanies, getInvitationOrigin } from "@/lib/env"
import { createAdminClient } from "@/lib/supabase/admin"

const invitationSchema = z.object({
  company: z.string().trim().min(1).max(120),
  email: z.email().max(254),
})

export async function inviteCompanyAdmin(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { supabase, user } = await requireUser()
  if (!canProvisionCompanies(user.id)) return failure("Tu cuenta no puede crear empresas.")

  const parsed = invitationSchema.safeParse({
    company: formData.get("company"),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
  })
  if (!parsed.success) return failure("Ingresá el nombre de la empresa y un correo válido.")

  const admin = createAdminClient()
  const { data: isConfirmed, error: reservationError } = await admin.rpc("prepare_company_invitation", {
    company_name: parsed.data.company,
    admin_email: parsed.data.email,
  })
  if (reservationError?.code === "23505") return failure(reservationError.message)
  if (reservationError) return failure("No se pudo preparar la invitación. Volvé a intentar.")

  const redirectTo = getInvitationOrigin()
  const { error } = isConfirmed
    ? await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo })
    : await admin.auth.admin.inviteUserByEmail(parsed.data.email, { redirectTo })

  if (error) {
    return failure("No se pudo enviar el correo. Para reintentar, usá el mismo nombre de empresa y correo.")
  }

  return { ok: true, data: undefined }
}
