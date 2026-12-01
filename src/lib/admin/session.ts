import "server-only"
import { connection } from "next/server"
import { redirect } from "next/navigation"
import { cache } from "react"
import { createClient } from "@/lib/supabase/server"

export const requireUser = cache(async () => {
  await connection()
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    redirect("/admin/login")
  }

  const { data: companyId, error: companyError } = await supabase.rpc("current_company_id")
  if (companyError) throw new Error("No se pudo verificar el acceso a la empresa.")
  if (!companyId) redirect("/admin/login?error=access")
  return { supabase, user: data.user, companyId }
})

export function safeAdminPath(value: FormDataEntryValue | null) {
  const text = String(value ?? "")
  if (!text.startsWith("/admin") || text.startsWith("//") || text.startsWith("/admin/login")) {
    return "/admin"
  }
  if (text.includes("://") || text.includes("\\")) return "/admin"
  return text
}
