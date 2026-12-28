import Link from "next/link"
import { confirmPasswordLink } from "@/app/admin/actions/auth"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Confirmar acceso · NEX-ART", referrer: "no-referrer" }
export const instant = false

export default async function ConfirmPage({ searchParams }: {
  searchParams: Promise<{ token_hash?: string; type?: string }>
}) {
  const { token_hash, type } = await searchParams

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">
        {type === "invite" ? "Aceptá tu invitación a NEX-ART" : "Confirmá la recuperación"}
      </h1>
      {typeof token_hash === "string" && (type === "invite" || type === "recovery") ? (
        <form action={confirmPasswordLink}>
          <input type="hidden" name="token_hash" value={token_hash} />
          <input type="hidden" name="type" value={type} />
          <Button type="submit" className="w-full">Confirmar correo y continuar</Button>
        </form>
      ) : (
        <Link href="/admin/recuperar" className="text-sm underline underline-offset-4">Pedir un enlace nuevo</Link>
      )}
    </main>
  )
}
