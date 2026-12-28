export const APP_TIME_ZONE = "America/Argentina/Buenos_Aires"
export const LEGACY_COMPANY_ID = "00000000-0000-4000-8000-000000000001"

export const STORAGE_BUCKETS = {
  templates: "art-templates",
  vouchers: "signed-vouchers",
} as const

export const TRIP_STATUSES = [
  "pendiente",
  "asignado",
  "firmado",
  "cancelado",
] as const

export const DRIVER_TYPES = ["particular", "agencia"] as const

export const SIGNER_RELATIONS = ["titular", "familiar_acompanante"] as const

export const INTAKE_CHANNELS = ["web", "excel", "email"] as const

/** Cantidad de vouchers estampados en el PDF triplicado. */
export const TRIP_MODALITIES = [
  "solo_ida", "retorno_propio", "solo_retorno", "ida_retorno", "viaje_intermedio",
] as const

export const TRIP_MODALITY_LABELS: Record<(typeof TRIP_MODALITIES)[number], string> = {
  solo_ida: "Solo ida (1 voucher)",
  retorno_propio: "Ida y regreso por sus medios (solo firma la ida)",
  solo_retorno: "Solo retorno (1 voucher)",
  ida_retorno: "Ida y retorno (2 firmas, 2 vouchers)",
  viaje_intermedio: "Viaje intermedio (3 firmas, 3 vouchers)",
}

export const TRIP_MODALITY_VOUCHER_COUNT: Record<(typeof TRIP_MODALITIES)[number], 1 | 2 | 3> = {
  solo_ida: 1,
  retorno_propio: 1,
  solo_retorno: 1,
  ida_retorno: 2,
  viaje_intermedio: 3,
}

export const MANUAL_TRIP_MODALITIES = [...TRIP_MODALITIES, "ida_retorno_separado"] as const
export type ManualTripModality = (typeof MANUAL_TRIP_MODALITIES)[number]

export function needsScheduledReturn(modality: ManualTripModality) {
  return modality === "ida_retorno" || modality === "ida_retorno_separado" || modality === "viaje_intermedio"
}

export const TRIP_PAGE_SIZE = 40

export const EMAIL_PAGE_SIZE = 20
