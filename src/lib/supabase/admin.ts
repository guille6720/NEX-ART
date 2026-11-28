import "server-only"
import { createClient } from "@supabase/supabase-js"
import { getSupabasePublicEnv, getSupabaseServiceRoleKey } from "@/lib/env"
import type { Database } from "@/types/database"

/**
 * Cliente con service role. Ignora RLS.
 * Usarlo solo en Route Handlers y acciones de servidor: firma pública,
 * lectura del viaje por token y escritura del PDF final.
 */
export function createAdminClient() {
  const { url } = getSupabasePublicEnv()

  return createClient<Database>(url, getSupabaseServiceRoleKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}
