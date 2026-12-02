import { NextResponse } from "next/server"
import { getGoogleAuthOrigin } from "@/lib/env"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get("code")
  const appUrl = getGoogleAuthOrigin(request.headers.get("host"))
  if (!code) return NextResponse.redirect(new URL("/admin/login?error=google", appUrl))

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) return NextResponse.redirect(new URL("/admin/login?error=google", appUrl))

  const { data: companyId } = await supabase.rpc("claim_company_invitation")
  if (!companyId) {
    await supabase.auth.signOut({ scope: "local" })
    return NextResponse.redirect(new URL("/admin/login?error=access", appUrl))
  }

  return NextResponse.redirect(new URL("/admin", appUrl))
}
