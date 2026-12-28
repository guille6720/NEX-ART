"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { coordinatesConfigSchema } from "@/lib/pdf/coordinates"
import { STORAGE_BUCKETS, templateStoragePath } from "@/lib/storage"
import { artDetailsSchema } from "@/lib/admin/schemas"
import { requireUser } from "@/lib/admin/session"
import { isValidCuit, normalizeCuit } from "@/lib/admin/normalize"
import { parseInboundEmailsInput } from "@/lib/email/resolve-art"
import { failure, fieldErrorsFromZod, type ActionResult } from "@/lib/admin/labels"
import {
  MAX_TEMPLATE_BYTES,
  assertPdfMagic,
  isPdfUpload,
} from "@/lib/uploads"

export async function saveArt(
  _previous: ActionResult<{ id: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ id: string }> | null> {
  const { supabase } = await requireUser()
  const idValue = String(formData.get("id") ?? "").trim()
  const parsed = artDetailsSchema.safeParse({
    id: idValue || null,
    name: String(formData.get("name") ?? ""),
    cuit: String(formData.get("cuit") ?? ""),
    inbound_emails: String(formData.get("inbound_emails") ?? ""),
  })

  if (!parsed.success) {
    return failure("Revisá los datos de la ART.", fieldErrorsFromZod(parsed.error.issues))
  }

  const cuit = parsed.data.cuit ? normalizeCuit(parsed.data.cuit) : null
  if (cuit && !isValidCuit(cuit)) {
    return failure("Revisá el CUIT.", { cuit: "El CUIT no es válido." })
  }

  const inboundEmails = parseInboundEmailsInput(parsed.data.inbound_emails ?? "")

  if (parsed.data.id) {
    const { error } = await supabase
      .from("arts")
      .update({ name: parsed.data.name, cuit, inbound_emails: inboundEmails })
      .eq("id", parsed.data.id)

    if (error) return failure(error.message)
    revalidatePath("/admin/arts")
    revalidatePath(`/admin/arts/${parsed.data.id}`)
    return { ok: true, data: { id: parsed.data.id } }
  }

  const { data, error } = await supabase
    .from("arts")
    .insert({ name: parsed.data.name, cuit, inbound_emails: inboundEmails })
    .select("id")
    .single()

  if (error || !data) return failure(error?.message ?? "No se pudo crear la ART.")
  revalidatePath("/admin/arts")
  redirect(`/admin/arts/${data.id}`)
}

export async function uploadArtTemplate(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult | null> {
  const { supabase, companyId } = await requireUser()
  const artId = String(formData.get("art_id") ?? "")
  const file = formData.get("file")

  if (!z.uuid().safeParse(artId).success) return failure("ART inválida.")
  if (!(file instanceof File) || file.size === 0) return failure("Elegí un PDF.")
  if (!isPdfUpload(file)) {
    return failure("El archivo tiene que ser un PDF (.pdf).")
  }
  if (file.size > MAX_TEMPLATE_BYTES) return failure("El PDF no puede superar 10 MB.")

  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!assertPdfMagic(bytes)) return failure("El contenido del archivo no es un PDF válido.")

  const { data: art, error: artError } = await supabase
    .from("arts").select("id").eq("id", artId).maybeSingle()
  if (artError || !art) return failure("No pudimos encontrar esa ART.")

  const path = templateStoragePath(companyId, artId)
  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKETS.templates)
    .upload(path, bytes, { contentType: "application/pdf", upsert: true })

  if (uploadError) return failure(uploadError.message)

  const { error } = await supabase
    .from("arts")
    .update({ template_pdf_url: path })
    .eq("id", artId)

  if (error) return failure(error.message)
  revalidatePath(`/admin/arts/${artId}`)
  return { ok: true, data: undefined }
}

export async function saveArtCoordinates(artId: string, config: unknown): Promise<ActionResult> {
  const { supabase } = await requireUser()
  if (!z.uuid().safeParse(artId).success) return failure("ART inválida.")

  const parsed = coordinatesConfigSchema.safeParse(config)
  if (!parsed.success) {
    return failure("El JSON de coordenadas no es válido.")
  }

  const { error } = await supabase
    .from("arts")
    .update({ coordinates_config: parsed.data })
    .eq("id", artId)

  if (error) return failure(error.message)
  revalidatePath(`/admin/arts/${artId}`)
  return { ok: true, data: undefined }
}
