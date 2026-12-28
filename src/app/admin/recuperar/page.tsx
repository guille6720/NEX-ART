import Link from "next/link"
import { RecoveryForm } from "@/components/admin/password-forms"

export const metadata = { title: "Recuperar contraseña · NEX-ART" }
export const instant = false

export default async function RecoveryPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams

  return (
    <main className="flex flex-1 flex-col justify-center px-4 py-10">
      <div className="mx-auto flex w-full max-w-sm flex-col gap-6 rounded-3xl border bg-card p-6 shadow-lg">
        <h1 className="text-2xl font-semibold tracking-tight">Recuperar contraseña</h1>
        {error === "link" && (
          <p role="alert" className="text-sm text-destructive">Este enlace venció o ya se usó. Pedí uno nuevo.</p>
        )}
        <RecoveryForm />
        <Link href="/admin/login" className="text-sm underline underline-offset-4">Volver a ingresar</Link>
      </div>
    </main>
  )
}
