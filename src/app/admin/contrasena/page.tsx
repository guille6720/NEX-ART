import { loginWithGoogle } from "@/app/admin/actions/auth"
import { PasswordForm } from "@/components/admin/password-forms"
import { Button } from "@/components/ui/button"
import { requireUser } from "@/lib/admin/session"

export const metadata = { title: "Elegir contraseña · NEX-ART" }
export const instant = false

export default async function PasswordPage({ searchParams }: {
  searchParams: Promise<{ invitacion?: string }>
}) {
  const [{ user }, { invitacion }] = await Promise.all([requireUser(), searchParams])

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Elegí tu contraseña</h1>
      <p className="text-sm text-muted-foreground">Usá al menos 12 caracteres.</p>
      <PasswordForm />
      {invitacion === "1" && (
        <form action={loginWithGoogle} className="space-y-2">
          <p className="text-sm text-muted-foreground">También podés entrar con Google usando {user.email}.</p>
          <Button type="submit" variant="outline" className="w-full">Continuar con Google</Button>
        </form>
      )}
    </main>
  )
}
