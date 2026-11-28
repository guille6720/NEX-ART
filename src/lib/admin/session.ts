import "server-only"
import { connection } from "next/server"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export async function requireUser() {
  await connection()
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    redirect("/admin/login")
  }

  return { supabase, user: data.user }
}

export function safeAdminPath(value: FormDataEntryValue | null) {
  const text = String(value ?? "")
  if (!text.startsWith("/admin") || text.startsWith("//") || text.startsWith("/admin/login")) {
    return "/admin"
  }
  if (text.includes("://") || text.includes("\\")) return "/admin"
  return text
}
