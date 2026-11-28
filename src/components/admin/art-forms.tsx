"use client"

import { useActionState } from "react"
import { saveArt, uploadArtTemplate } from "@/app/admin/actions/arts"
import { Field } from "@/components/admin/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

export function ArtCreateForm() {
  const [state, action, pending] = useActionState(saveArt, null)
  const errors = state?.ok === false ? state.fieldErrors : undefined

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
      <Field label="Nombre" htmlFor="art-name" error={errors?.name}>
        <Input id="art-name" name="name" required />
      </Field>
      <Field label="CUIT" htmlFor="art-cuit" error={errors?.cuit}>
        <Input id="art-cuit" name="cuit" placeholder="30-12345678-1" />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Crear ART"}
      </Button>
      {state?.ok === false ? <p className="text-sm text-destructive sm:col-span-3">{state.error}</p> : null}
    </form>
  )
}

export function ArtDetailsForm({
  id,
  name,
  cuit,
  inboundEmails,
}: {
  id: string
  name: string
  cuit: string | null
  inboundEmails: string[]
}) {
  const [state, action, pending] = useActionState(saveArt, null)
  const errors = state?.ok === false ? state.fieldErrors : undefined

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-3 sm:grid-cols-[1fr_180px] sm:items-end">
        <Field label="Nombre" htmlFor="edit-art-name" error={errors?.name}>
          <Input id="edit-art-name" name="name" defaultValue={name} required />
        </Field>
        <Field label="CUIT" htmlFor="edit-art-cuit" error={errors?.cuit}>
          <Input id="edit-art-cuit" name="cuit" defaultValue={cuit ?? ""} placeholder="30-12345678-1" />
        </Field>
      </div>
      <Field
        label="Remitentes de email (uno por línea)"
        htmlFor="edit-art-inbound"
        error={errors?.inbound_emails}
      >
        <Textarea
          id="edit-art-inbound"
          name="inbound_emails"
          defaultValue={inboundEmails.join("\n")}
          placeholder={"avisos@provinciaart.com.ar\n@otraart.com"}
          className="min-h-24"
        />
      </Field>
      <p className="text-xs text-muted-foreground">
        Podés poner un email completo o un dominio con @. Sirve para reconocer la ART en el webhook.
      </p>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </Button>
      </div>
      {state?.ok === false ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state?.ok ? <p className="text-sm text-muted-foreground">Datos guardados.</p> : null}
    </form>
  )
}

export function TemplateUploadForm({ artId }: { artId: string }) {
  const [state, action, pending] = useActionState(uploadArtTemplate, null)

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="art_id" value={artId} />
      <Field label="PDF base" htmlFor="template">
        <input
          id="template"
          name="file"
          type="file"
          accept="application/pdf,.pdf"
          required
          className="text-sm file:mr-3 file:rounded-lg file:border file:bg-muted file:px-3 file:py-1.5"
        />
      </Field>
      {state?.ok === false ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state?.ok ? <p className="text-sm text-muted-foreground">Plantilla actualizada.</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Subiendo…" : "Subir PDF"}
        </Button>
      </div>
    </form>
  )
}
