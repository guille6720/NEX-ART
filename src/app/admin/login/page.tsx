import Link from "next/link"
import { loginWithGoogle } from "@/app/admin/actions/auth"
import { LoginForm } from "@/components/admin/login-form"
import { NexArtLogo } from "@/components/nex-art-logo"
import { Button } from "@/components/ui/button"
import { safeAdminPath } from "@/lib/admin/session"

export const metadata = {
  title: "Ingresar · Traslados ART",
}

export const instant = false

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string }>
}) {
  const params = await searchParams
  const nextValue = Array.isArray(params.next) ? params.next[0] : params.next
  const nextPath = safeAdminPath(nextValue ?? null)

  return (
    <main className="mx-auto flex min-h-full w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div className="space-y-3">
        <NexArtLogo width={192} />
        <h1 className="text-2xl font-semibold tracking-tight">Ingresar</h1>
      </div>
      {params.error === "access" && (
        <p role="alert" className="text-sm text-destructive">
          Esta cuenta todavía no tiene acceso. Usá el correo de la invitación que te envió OpusOrg.
        </p>
      )}
      {params.error === "google" && (
        <p role="alert" className="text-sm text-destructive">
          No pudimos iniciar sesión con Google. Volvé a intentar o ingresá con tu contraseña.
        </p>
      )}
      <LoginForm nextPath={nextPath} />
      <form action={loginWithGoogle}>
        <Button type="submit" variant="outline" className="w-full">Continuar con Google</Button>
      </form>
      <Link href="/admin/recuperar" className="text-center text-sm underline underline-offset-4">
        Olvidé mi contraseña
      </Link>
    </main>
  )
}
