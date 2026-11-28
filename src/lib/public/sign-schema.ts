import { z } from "zod"
import { SIGNER_RELATIONS } from "@/lib/constants"
import { normalizeDni } from "@/lib/admin/normalize"

const gpsSchema = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  })
  .nullable()

export const signTripBodySchema = z
  .object({
    signer_relation: z.enum(SIGNER_RELATIONS),
    signer_name: z.string().trim().min(1, "Ingresá el nombre de quien firma.").max(200),
    signer_dni: z.string().trim().max(20).optional().nullable(),
    signature_png: z
      .string()
      .min(1, "Falta la firma.")
      .refine(
        (value) => value.startsWith("data:image/png;base64,"),
        "La firma tiene que ser un PNG.",
      )
      .refine((value) => value.length <= 1_500_000, "La firma es demasiado grande."),
    gps: gpsSchema.optional().default(null),
  })
  .superRefine((value, context) => {
    if (value.signer_relation !== "familiar_acompanante") return
    const dni = normalizeDni(value.signer_dni ?? "")
    if (dni.length < 6 || dni.length > 10) {
      context.addIssue({
        code: "custom",
        path: ["signer_dni"],
        message: "El DNI del acompañante tiene que tener entre 6 y 10 dígitos.",
      })
    }
  })

export type SignTripBody = z.infer<typeof signTripBodySchema>

export function formatGpsCoords(gps: { latitude: number; longitude: number } | null | undefined) {
  if (!gps) return null
  return `${gps.latitude.toFixed(6)},${gps.longitude.toFixed(6)}`
}
