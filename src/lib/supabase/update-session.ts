import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { getSupabasePublicEnv } from "@/lib/env"

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })
  const { url, anonKey } = getSupabasePublicEnv()

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options)
        })
        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value)
        })
      },
    },
  })

  const { data } = await supabase.auth.getUser()
  const pathname = request.nextUrl.pathname
  const isLogin = pathname === "/admin/login"

  if (!data.user && !isLogin) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = "/admin/login"
    redirectUrl.search = ""
    redirectUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`)
    return copyCookies(NextResponse.redirect(redirectUrl), supabaseResponse)
  }

  if (data.user && isLogin) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = "/admin"
    redirectUrl.search = ""
    return copyCookies(NextResponse.redirect(redirectUrl), supabaseResponse)
  }

  return supabaseResponse
}

function copyCookies(response: NextResponse, session: NextResponse) {
  session.cookies.getAll().forEach((cookie) => {
    response.cookies.set(cookie)
  })
  return response
}
