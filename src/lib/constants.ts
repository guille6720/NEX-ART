export const APP_TIME_ZONE = "America/Argentina/Buenos_Aires"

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

export const TRIP_PAGE_SIZE = 40

export const EMAIL_PAGE_SIZE = 20
