import Link from "next/link"
import { Folder } from "lucide-react"
import { listDriverFolders } from "@/lib/admin/driver-vouchers"
import { requireUser } from "@/lib/admin/session"

export const metadata = {
  title: "Carpetas · Traslados ART",
}

export default async function VouchersPage() {
  const { supabase } = await requireUser()
  const { folders, error } = await listDriverFolders(supabase)

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Carpetas de choferes</h1>
        <p className="text-sm text-muted-foreground">
          Cada chofer tiene su carpeta. Adentro están los PDF firmados con el nombre del paciente y la
          fecha.
        </p>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {!error && folders.length === 0 ? (
        <p className="rounded-xl border bg-card px-4 py-8 text-sm text-muted-foreground">
          Todavía no hay choferes. Creá uno en Choferes para generar su carpeta.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {folders.map((folder) => (
          <Link
            key={folder.id}
            href={`/admin/vouchers/${folder.id}`}
            className="flex items-start gap-3 rounded-xl border bg-card p-4 transition hover:border-foreground/30 hover:bg-muted/40"
          >
            <Folder className="mt-0.5 size-6 shrink-0 text-amber-700" aria-hidden />
            <div className="min-w-0">
              <p className="truncate font-medium">{folder.name}</p>
              <p className="text-sm text-muted-foreground">
                {folder.signedCount === 0
                  ? "Vacía"
                  : `${folder.signedCount} PDF${folder.signedCount === 1 ? "" : "s"}`}
                {!folder.active ? " · inactivo" : ""}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
