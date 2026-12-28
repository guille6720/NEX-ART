"use server"

import { redirect } from "next/navigation"
import { headers } from "next/headers"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { safeAdminPath } from "@/lib/admin/session"
import { failure, type ActionResult } from "@/lib/admin/labels"
import { getAppUrl, getGoogleAuthOrigin } from "@/lib/env"

export async function login(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult | null> {
  const email = String(formData.get("email") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  const nextPath = safeAdminPath(formData.get("next"))

  if (!email || !password) {
    return failure("Ingresá el email y la contraseña.")
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return failure("No pudimos iniciar sesión. Revisá el email y la contraseña.")
  }

  const { data: companyId } = await supabase.rpc("claim_company_invitation")
  if (!companyId) {
    await supabase.auth.signOut({ scope: "local" })
    return failure("Tu cuenta todavía no tiene acceso a NEX-ART. Pedile una invitación a OpusOrg.")
  }

  redirect(nextPath)
}

export async function loginWithGoogle() {
  const requestHost = (await headers()).get("host")
  const callback = new URL("/auth/google", getGoogleAuthOrigin(requestHost))
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callback.href,
      queryParams: { prompt: "select_account" },
    },
  })

  if (error || !data.url) redirect("/admin/login?error=google")
  redirect(data.url)
}

export async function sendPasswordRecovery(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const email = z.email().max(254).safeParse(String(formData.get("email") ?? "").trim().toLowerCase())
  if (!email.success) return failure("Ingresá un correo electrónico válido.")

  const supabase = await createClient()
  await supabase.auth.resetPasswordForEmail(email.data, { redirectTo: getAppUrl() })
  // Keep the response identical for existing and unknown accounts.
  return { ok: true, data: undefined }
}

export async function confirmPasswordLink(formData: FormData) {
  const tokenHash = formData.get("token_hash")
  const type = formData.get("type")
  if (typeof tokenHash !== "string" || !/^[a-zA-Z0-9_-]{20,200}$/.test(tokenHash) ||
      (type !== "invite" && type !== "recovery")) {
    redirect("/admin/recuperar?error=link")
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
  if (error) redirect("/admin/recuperar?error=link")

  const { data: companyId } = await supabase.rpc("claim_company_invitation")
  if (!companyId) {
    await supabase.auth.signOut({ scope: "local" })
    redirect("/admin/login?error=access")
  }

  redirect(type === "invite" ? "/admin/contrasena?invitacion=1" : "/admin/contrasena")
}

export async function setAdminPassword(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const password = String(formData.get("password") ?? "")
  if (password.length < 12 || new TextEncoder().encode(password).length > 72) {
    return failure("Usá entre 12 y 72 caracteres (las letras con tilde y los símbolos pueden ocupar más espacio).")
  }
  if (password !== formData.get("repeat_password")) {
    return failure("Las contraseñas tienen que coincidir.")
  }

  const supabase = await createClient()
  const { data: companyId, error: membershipError } = await supabase.rpc("current_company_id")
  if (membershipError || !companyId) return failure("Tu sesión venció. Pedí un enlace nuevo.")

  const { error } = await supabase.auth.updateUser({ password })
  if (error) return failure("No pudimos guardar la contraseña. Elegí otra o pedí un enlace nuevo.")

  redirect("/admin")
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/admin/login")
}
