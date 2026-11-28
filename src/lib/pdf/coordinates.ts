import { z } from "zod"

const textFieldSchema = z.object({
  x: z.number(),
  y: z.number(),
  size: z.number().positive().optional(),
  maxWidth: z.number().positive().optional(),
  /** Cantidad máxima de renglones. Por defecto 1 en campos cortos y 2 en origen/destino. */
  maxLines: z.number().int().positive().optional(),
})

const imageFieldSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
})

/**
 * Coordenadas en puntos PDF, origen abajo a la izquierda (pdf-lib).
 * A4 típico: 595.28 × 841.89.
 *
 * El voucher de referencia tiene 3 bloques idénticos (triplicado).
 * `section_offsets` replica el mismo estampado en cada copia.
 */
export const coordinatesConfigSchema = z.object({
  patient_name: textFieldSchema,
  dni: textFieldSchema,
  claim_number: textFieldSchema,
  origin: textFieldSchema,
  destination: textFieldSchema,
  date: textFieldSchema,
  /** Hora de ida (opcional). Si falta, la hora va junto a la fecha. */
  time: textFieldSchema.optional(),
  signature_img: imageFieldSchema,
  clarification: textFieldSchema,
  /** DNI del firmante cuando es familiar/acompañante (opcional). */
  signer_dni: textFieldSchema.optional(),
  timestamp: textFieldSchema,
  gps: textFieldSchema.optional(),
  /**
   * Desplazamientos verticales para cada ejemplar del triplicado.
   * El primero suele ser 0 (bloque superior).
   */
  section_offsets: z.array(z.number()).min(1).max(6).optional(),
})

export type CoordinatesConfig = z.infer<typeof coordinatesConfigSchema>
export type PdfTextField = z.infer<typeof textFieldSchema>
export type PdfImageField = z.infer<typeof imageFieldSchema>

/**
 * Preset calibrado sobre `VOUCHER_TRASLADOS` (A4 595.28×841.89, rotación 0).
 * Baselines tomadas del texto embebido del PDF (bloque superior):
 * Hora ida 730.9 · Siniestro/Fecha 711.9 · Nombre/DNI 692.9 · Origen 673.9 ·
 * Destino 654.9 · Firma/Aclaración 625.9 · Observaciones 602.9.
 * Separación entre bloques ≈ 280 / 561 pt.
 */
export const VOUCHER_TRASLADOS_COORDINATES: CoordinatesConfig = {
  // "Hora ida:" x≈368.5 w≈36.5 → valor a la derecha, antes de "Hora retorno"
  time: { x: 408, y: 731, size: 9, maxWidth: 48, maxLines: 1 },
  // "Nº de Siniestro:" → valor; "Fecha traslado:" + casillas DD/MM/YYYY
  claim_number: { x: 95, y: 712, size: 9, maxWidth: 250, maxLines: 1 },
  date: { x: 432, y: 712, size: 9, maxWidth: 130, maxLines: 1 },
  // "Apellido y Nombre:" / "DNI/CUIL/CUIT:"
  patient_name: { x: 110, y: 693, size: 9, maxWidth: 240, maxLines: 1 },
  dni: { x: 448, y: 693, size: 9, maxWidth: 118, maxLines: 1 },
  // Recorrido a renglón completo (sin wrap: el renglón siguiente es otro campo)
  origin: { x: 168, y: 674, size: 8, maxWidth: 390, maxLines: 1 },
  destination: { x: 172, y: 655, size: 8, maxWidth: 386, maxLines: 1 },
  // Firma izquierda entre Destino (655) y Observaciones (603); aclaración a la derecha
  signature_img: { x: 95, y: 608, width: 185, height: 28 },
  clarification: { x: 372, y: 626, size: 8, maxWidth: 185, maxLines: 1 },
  signer_dni: { x: 372, y: 614, size: 7, maxWidth: 185, maxLines: 1 },
  // "Observaciones:" — momento de firma y GPS
  timestamp: { x: 95, y: 603, size: 7, maxWidth: 190, maxLines: 1 },
  gps: { x: 290, y: 603, size: 7, maxWidth: 260, maxLines: 1 },
  section_offsets: [0, -280, -561],
}

/** Alias usado por altas nuevas y por el SQL default conceptual. */
export const DEFAULT_COORDINATES_CONFIG: CoordinatesConfig = VOUCHER_TRASLADOS_COORDINATES

export function withSectionOffset(
  config: CoordinatesConfig,
  offsetY: number,
): CoordinatesConfig {
  const shiftText = (field: PdfTextField): PdfTextField => ({
    ...field,
    y: field.y + offsetY,
  })
  const shiftImage = (field: PdfImageField): PdfImageField => ({
    ...field,
    y: field.y + offsetY,
  })

  return {
    ...config,
    patient_name: shiftText(config.patient_name),
    dni: shiftText(config.dni),
    claim_number: shiftText(config.claim_number),
    origin: shiftText(config.origin),
    destination: shiftText(config.destination),
    date: shiftText(config.date),
    time: config.time ? shiftText(config.time) : undefined,
    signature_img: shiftImage(config.signature_img),
    clarification: shiftText(config.clarification),
    signer_dni: config.signer_dni ? shiftText(config.signer_dni) : undefined,
    timestamp: shiftText(config.timestamp),
    gps: config.gps ? shiftText(config.gps) : undefined,
    section_offsets: [0],
  }
}
