function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}. Revisá .env.local.`)
  }
  return value
}

export function getSupabasePublicEnv() {
  return {
    url: required("NEXT_PUBLIC_SUPABASE_URL"),
    anonKey: required("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  }
}

export function getSupabaseServiceRoleKey() {
  return required("SUPABASE_SERVICE_ROLE_KEY")
}

export function getAppUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(
    /\/$/,
    "",
  )
}

export function getInvitationOrigin() {
  const configured = process.env.NEX_ART_INVITATION_ORIGIN?.trim()
  if (!configured) return getAppUrl()

  const url = new URL(configured)
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("NEX_ART_INVITATION_ORIGIN debe ser un origen HTTPS.")
  }
  return url.origin
}

export function getGoogleAuthOrigin(requestHost?: string | null) {
  const invitationOrigin = getInvitationOrigin()
  return requestHost === new URL(invitationOrigin).host ? invitationOrigin : getAppUrl()
}

export function canProvisionCompanies(userId: string) {
  return process.env.NEX_ART_PLATFORM_ADMIN_IDS?.split(",").some((id) => id.trim() === userId) ?? false
}
