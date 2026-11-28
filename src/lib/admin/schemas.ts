import { z } from "zod"
import { DRIVER_TYPES, TRIP_STATUSES } from "@/lib/constants"
import { isValidCuit, normalizeCuit, normalizeDni } from "@/lib/admin/normalize"
import { argentinaLocalInputToIso } from "@/lib/datetime"

export const driverSchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().trim().min(1, "Ingresá el nombre.").max(160),
  type: z.enum(DRIVER_TYPES, { error: "Elegí particular o agencia." }),
  phone: z.string().trim().max(40).nullable(),
  active: z.boolean(),
})

export const artDetailsSchema = z
  .object({
    id: z.uuid().nullable(),
    name: z.string().trim().min(1, "Ingresá el nombre de la ART.").max(160),
    cuit: z.string().trim().max(20),
    inbound_emails: z.string().trim().max(2000).optional().default(""),
  })
  .superRefine((value, context) => {
    if (!value.cuit) return
    const cuit = normalizeCuit(value.cuit)
    if (!cuit || !isValidCuit(cuit)) {
      context.addIssue({
        code: "custom",
        path: ["cuit"],
        message: "El CUIT tiene que tener 11 dígitos y un verificador válido.",
      })
    }
  })

export const tripFormSchema = z.object({
  art_id: z.uuid("Elegí una ART."),
  driver_id: z.uuid().nullable(),
  patient_name: z.string().trim().min(1, "Ingresá el nombre del paciente.").max(200),
  patient_dni: z
    .string()
    .trim()
    .min(1, "Ingresá el DNI.")
    .transform(normalizeDni)
    .refine((value) => value.length >= 6 && value.length <= 10, "El DNI tiene que tener entre 6 y 10 dígitos."),
  claim_number: z.string().trim().min(1, "Ingresá el número de siniestro.").max(80),
  origin_address: z.string().trim().min(1, "Ingresá el origen.").max(300),
  destination_address: z.string().trim().min(1, "Ingresá el destino.").max(300),
  scheduled_local: z
    .string()
    .trim()
    .refine((value) => argentinaLocalInputToIso(value) !== null, "Ingresá una fecha y hora válidas."),
})

export const importRowSchema = z.object({
  row: z.number().int().positive(),
  patient_name: z.string().trim().min(1).max(200),
  patient_dni: z.string().trim().min(6).max(10),
  claim_number: z.string().trim().min(1).max(80),
  origin_address: z.string().trim().min(1).max(300),
  destination_address: z.string().trim().min(1).max(300),
  scheduled_at: z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Fecha inválida."),
})

export const importTripsSchema = z.object({
  art_id: z.uuid(),
  driver_id: z.uuid().nullable(),
  rows: z.array(importRowSchema).min(1, "No hay filas válidas para importar.").max(2000),
})

export function isTripStatus(value: string): value is (typeof TRIP_STATUSES)[number] {
  return TRIP_STATUSES.some((status) => status === value)
}
