import { z } from "zod"
import { SIGNER_RELATIONS } from "@/lib/constants"
import { normalizeDni } from "@/lib/admin/normalize"

const gpsSchema = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  })
  .nullable()

const signaturePngSchema = z
  .string()
  .min(1, "Falta la firma.")
  .refine(
    (value) => value.startsWith("data:image/png;base64,"),
    "La firma tiene que ser un PNG.",
  )
  .refine((value) => value.length <= 1_500_000, "La firma es demasiado grande.")

export const signTripBodySchema = z
  .object({
    signer_relation: z.enum(SIGNER_RELATIONS),
    trip_revision: z.int32().positive().optional().default(1),
    signer_name: z.string().trim().min(1, "Ingresá el nombre de quien firma.").max(200),
    signer_dni: z.string().trim().max(20).optional().nullable(),
    patient_dni: z
      .string()
      .trim()
      .min(1, "Ingresá el DNI del paciente.")
      .transform(normalizeDni)
      .refine((value) => value.length >= 6 && value.length <= 10, "El DNI del paciente tiene que tener entre 6 y 10 dígitos."),
    signature_png: signaturePngSchema,
    /** Firma del tramo intermedio (viaje_intermedio). */
    signature_png_intermediate: signaturePngSchema.optional().nullable(),
    /** Firma del retorno (ida_retorno y viaje_intermedio). */
    signature_png_return: signaturePngSchema.optional().nullable(),
    gps: gpsSchema.optional().default(null),
  })
  .superRefine((value, context) => {
    if (value.signer_relation === "familiar_acompanante") {
      const dni = normalizeDni(value.signer_dni ?? "")
      if (dni.length < 6 || dni.length > 10) {
        context.addIssue({
          code: "custom",
          path: ["signer_dni"],
          message: "El DNI del acompañante tiene que tener entre 6 y 10 dígitos.",
        })
      }
    }
  })

export type SignTripBody = z.infer<typeof signTripBodySchema>

export function formatGpsCoords(gps: { latitude: number; longitude: number } | null | undefined) {
  if (!gps) return null
  return `${gps.latitude.toFixed(6)},${gps.longitude.toFixed(6)}`
}
