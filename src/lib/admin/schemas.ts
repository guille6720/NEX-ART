import { z } from "zod"
import { DRIVER_TYPES, MANUAL_TRIP_MODALITIES, TRIP_STATUSES } from "@/lib/constants"
import { isValidCuit, normalizeCuit, normalizeDni } from "@/lib/admin/normalize"
import { PATIENT_PHONE_ERROR, isValidPatientPhone } from "@/lib/patient-phone"
import { argentinaDateOrDateTimeToIso, argentinaLocalInputToIso } from "@/lib/datetime"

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

const optionalDni = z
  .string()
  .trim()
  .optional()
  .default("")
  .transform((value) => (value ? normalizeDni(value) : ""))
  .refine(
    (value) => !value || (value.length >= 6 && value.length <= 10),
    "El DNI tiene que tener entre 6 y 10 dígitos.",
  )

const optionalPhone = z
  .string()
  .trim()
  .optional()
  .default("")
  .refine((value) => !value || isValidPatientPhone(value), PATIENT_PHONE_ERROR)

export const tripFormSchema = z
  .object({
    art_id: z.uuid("Elegí una ART."),
    driver_id: z.uuid().nullable(),
    patient_name: z.string().trim().min(1, "Ingresá el nombre del paciente.").max(200),
    patient_dni: optionalDni,
    patient_phone: optionalPhone,
    claim_number: z.string().trim().max(80).optional().default(""),
    order_number: z.string().trim().max(80).optional().default(""),
    return_order_number: z.string().trim().max(80).optional().default(""),
    include_item: z.enum(["0", "1"]).optional().default("0"),
    trip_modality: z.enum(MANUAL_TRIP_MODALITIES, { error: "Elegí el tipo de viaje." }),
    origin_address: z.string().trim().min(1, "Ingresá el origen.").max(300),
    destination_address: z.string().trim().min(1, "Ingresá el destino.").max(300),
    intermediate_address: z.string().trim().max(300).optional().default(""),
    scheduled_local: z
      .string()
      .trim()
      .refine(
        (value) => argentinaDateOrDateTimeToIso(value) !== null,
        "Ingresá una fecha de traslado válida.",
      ),
    return_local: z.string().trim().optional().default(""),
  })
  .superRefine((value, context) => {
    if (value.trip_modality === "viaje_intermedio" && !value.intermediate_address.trim()) {
      context.addIssue({
        code: "custom",
        path: ["intermediate_address"],
        message: "Ingresá la dirección del tramo intermedio.",
      })
    }

    // Retorno requerido para ida+retorno (mismo enlace) y firmas separadas.
    if (
      value.trip_modality !== "ida_retorno_separado" &&
      value.trip_modality !== "ida_retorno"
    ) {
      return
    }

    const returnAt = argentinaDateOrDateTimeToIso(value.return_local)
    const outboundAt = argentinaDateOrDateTimeToIso(value.scheduled_local)
    if (value.trip_modality === "ida_retorno_separado" && !returnAt) {
      context.addIssue({
        code: "custom",
        path: ["return_local"],
        message: "Para firmas separadas ingresá al menos la fecha de retorno.",
      })
    } else if (returnAt && outboundAt && returnAt < outboundAt) {
      context.addIssue({
        code: "custom",
        path: ["return_local"],
        message: "La vuelta debe ser después de la ida.",
      })
    }
  })

export const importRowSchema = z.object({
  row: z.number().int().positive(),
  patient_name: z.string().trim().min(1).max(200),
  patient_dni: z.string().trim().max(10).optional().default(""),
  patient_phone: optionalPhone,
  claim_number: z.string().trim().max(80).optional().default(""),
  order_number: z.string().trim().max(80).optional().default(""),
  origin_address: z.string().trim().min(1).max(300),
  destination_address: z.string().trim().min(1).max(300),
  scheduled_at: z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Fecha inválida."),
  trip_modality: z.enum(["solo_ida", "solo_retorno", "retorno_propio"]).optional().default("solo_ida"),
})

export const importTripsSchema = z.object({
  art_id: z.uuid(),
  driver_id: z.uuid().nullable(),
  rows: z.array(importRowSchema).min(1, "No hay filas válidas para importar.").max(2000),
})

export function isTripStatus(value: string): value is (typeof TRIP_STATUSES)[number] {
  return TRIP_STATUSES.some((status) => status === value)
}

export { argentinaLocalInputToIso }
