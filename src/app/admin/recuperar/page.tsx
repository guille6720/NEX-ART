import Link from "next/link"
import { RecoveryForm } from "@/components/admin/password-forms"

export const metadata = { title: "Recuperar contraseña · NEX-ART" }
export const instant = false

export default async function RecoveryPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Recuperar contraseña</h1>
      {error === "link" && (
        <p role="alert" className="text-sm text-destructive">Este enlace venció o ya se usó. Pedí uno nuevo.</p>
      )}
      <RecoveryForm />
      <Link href="/admin/login" className="text-sm underline underline-offset-4">Volver a ingresar</Link>
    </main>
  )
}
