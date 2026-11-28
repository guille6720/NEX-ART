import Link from "next/link"
import { ArtCreateForm } from "@/components/admin/art-forms"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { formatCuit } from "@/lib/admin/normalize"
import { requireUser } from "@/lib/admin/session"
import { cn } from "cn"

export const metadata = {
  title: "ARTs · Traslados ART",
}

export default async function ArtsPage() {
  const { supabase } = await requireUser()
  const { data: arts, error } = await supabase.from("arts").select("*").order("name")

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">ARTs</h1>
        <p className="text-sm text-muted-foreground">
          Cada aseguradora tiene su PDF base y las coordenadas donde se estampan los datos.
        </p>
      </div>
      <div className="rounded-xl border bg-card p-4">
        <ArtCreateForm />
      </div>
      {error ? (
        <p className="text-sm text-destructive">
          No se pudieron leer las ART. Ejecutá `supabase/migrations/0002_admin.sql` si falta la columna cuit.{" "}
          {error.message}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Nombre</th>
                <th className="px-3 py-2 font-medium">CUIT</th>
                <th className="px-3 py-2 font-medium">Plantilla</th>
                <th className="px-3 py-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {(arts ?? []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-muted-foreground">
                    Todavía no hay ART cargadas.
                  </td>
                </tr>
              ) : (
                (arts ?? []).map((art) => (
                  <tr key={art.id} className="border-t">
                    <td className="px-3 py-3 font-medium">{art.name}</td>
                    <td className="px-3 py-3">{formatCuit(art.cuit)}</td>
                    <td className="px-3 py-3">
                      <Badge variant={art.template_pdf_url ? "secondary" : "outline"}>
                        {art.template_pdf_url ? "PDF cargado" : "Sin PDF"}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Link
                        href={`/admin/arts/${art.id}`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                      >
                        Configurar
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
