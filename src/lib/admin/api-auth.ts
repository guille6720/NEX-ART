import "server-only"
import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import type { User } from "@supabase/supabase-js"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"

export type ApiAuthOk = {
  ok: true
  supabase: SupabaseClient<Database>
  user: User
}

export type ApiAuthFail = {
  ok: false
  response: NextResponse
}

/** Sesión de administrador para Route Handlers bajo /api/admin. */
export async function requireApiUser(): Promise<ApiAuthOk | ApiAuthFail> {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Tenés que iniciar sesión." }, { status: 401 }),
    }
  }

  return { ok: true, supabase, user: data.user }
}
