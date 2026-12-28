import { z } from "zod"

export const emailWebhookSchema = z
  .object({
    message_id: z.string().trim().max(300).optional().nullable(),
    idempotency_key: z.string().trim().min(8).max(200).optional().nullable(),
    from: z
      .union([
        z.string().trim().min(3).max(320),
        z.object({
          email: z.string().trim().email().max(320),
          name: z.string().trim().max(200).optional().nullable(),
        }),
      ])
      .optional()
      .nullable(),
    from_email: z.string().trim().email().max(320).optional().nullable(),
    from_name: z.string().trim().max(200).optional().nullable(),
    subject: z.string().trim().max(500).optional().nullable(),
    text: z.string().max(100_000).optional().nullable(),
    html: z.string().max(200_000).optional().nullable(),
    body_text: z.string().max(100_000).optional().nullable(),
    body_html: z.string().max(200_000).optional().nullable(),
    received_at: z.string().datetime().optional().nullable(),
    art_id: z.uuid().optional().nullable(),
  })
  .superRefine((value, context) => {
    const text = value.text ?? value.body_text ?? ""
    const html = value.html ?? value.body_html ?? ""
    if (!text.trim() && !html.trim()) {
      context.addIssue({
        code: "custom",
        message: "El correo tiene que traer cuerpo en texto o HTML.",
        path: ["text"],
      })
    }
    if (text.length + html.length > 250_000) {
      context.addIssue({
        code: "custom",
        message: "El cuerpo del correo supera el tamaño máximo permitido.",
        path: ["text"],
      })
    }
  })

export type EmailWebhookInput = z.infer<typeof emailWebhookSchema>

export type ParsedTripFields = {
  patient_name: string | null
  patient_dni: string | null
  patient_phone: string | null
  claim_number: string | null
  origin_address: string | null
  destination_address: string | null
  scheduled_at: string | null
  art_name_hint: string | null
  art_cuit_hint: string | null
}

export const EMAIL_INTAKE_STATUSES = [
  "procesado",
  "revision",
  "ignorado",
  "error",
] as const

export type EmailIntakeStatus = (typeof EMAIL_INTAKE_STATUSES)[number]
