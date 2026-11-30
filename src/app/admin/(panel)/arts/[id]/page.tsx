import Link from "next/link"
import { notFound } from "next/navigation"
import { ArtDetailsForm, TemplateUploadForm } from "@/components/admin/art-forms"
import { CoordinatesEditor } from "@/components/admin/coordinates-editor"
import { buttonVariants } from "@/components/ui/button"
import { requireUser } from "@/lib/admin/session"
import { browserStorageUrl, STORAGE_BUCKETS } from "@/lib/storage"
import { cn } from "cn"
import { z } from "zod"

export const metadata = {
  title: "Configurar ART · Traslados ART",
}

export default async function ArtDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  const { supabase } = await requireUser()
  const { data: art } = await supabase.from("arts").select("*").eq("id", id).maybeSingle()
  if (!art) notFound()

  let signedUrl: string | null = null
  if (art.template_pdf_url) {
    const signed = await supabase.storage
      .from(STORAGE_BUCKETS.templates)
      .createSignedUrl(art.template_pdf_url, 60 * 30)
    signedUrl = signed.data ? browserStorageUrl(signed.data.signedUrl) : null
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">ART</p>
          <h1 className="text-2xl font-semibold tracking-tight">{art.name}</h1>
        </div>
        <Link href="/admin/arts" className={cn(buttonVariants({ variant: "outline" }))}>
          Volver
        </Link>
      </div>

      <section className="grid gap-4 rounded-xl border bg-card p-4">
        <h2 className="text-sm font-medium">Datos</h2>
        <ArtDetailsForm
          id={art.id}
          name={art.name}
          cuit={art.cuit}
          inboundEmails={art.inbound_emails ?? []}
        />
      </section>

      <section className="grid gap-4 rounded-xl border bg-card p-4 lg:grid-cols-2">
        <div className="grid gap-3">
          <h2 className="text-sm font-medium">Plantilla PDF</h2>
          <p className="text-sm text-muted-foreground">
            Se guarda en el bucket privado art-templates, en {art.id}/voucher.pdf.
          </p>
          <TemplateUploadForm artId={art.id} />
        </div>
        {signedUrl ? (
          <iframe title={`Plantilla de ${art.name}`} src={signedUrl} className="h-80 w-full rounded-lg border" />
        ) : (
          <p className="text-sm text-muted-foreground">Todavía no hay un PDF para previsualizar.</p>
        )}
      </section>

      <section className="grid gap-4 rounded-xl border bg-card p-4">
        <h2 className="text-sm font-medium">Coordenadas</h2>
        <CoordinatesEditor artId={art.id} value={art.coordinates_config} />
      </section>
    </div>
  )
}
