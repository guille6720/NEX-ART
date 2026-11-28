import { LoginForm } from "@/components/admin/login-form"
import { safeAdminPath } from "@/lib/admin/session"

export const metadata = {
  title: "Ingresar · Traslados ART",
}

export const instant = false

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>
}) {
  const params = await searchParams
  const nextValue = Array.isArray(params.next) ? params.next[0] : params.next
  const nextPath = safeAdminPath(nextValue ?? null)

  return (
    <main className="mx-auto flex min-h-full w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">Traslados ART</p>
        <h1 className="text-2xl font-semibold tracking-tight">Ingresar</h1>
      </div>
      <LoginForm nextPath={nextPath} />
    </main>
  )
}
