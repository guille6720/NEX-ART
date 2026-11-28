"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { safeAdminPath } from "@/lib/admin/session"
import { failure, type ActionResult } from "@/lib/admin/labels"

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

  redirect(nextPath)
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/admin/login")
}
