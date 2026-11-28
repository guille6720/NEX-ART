import type { DriverType, IntakeChannel, TripStatus } from "@/types/database"

export const TRIP_STATUS_LABELS: Record<TripStatus, string> = {
  pendiente: "Pendiente",
  asignado: "Asignado",
  firmado: "Firmado",
  cancelado: "Cancelado",
}

export const DRIVER_TYPE_LABELS: Record<DriverType, string> = {
  particular: "Particular",
  agencia: "Agencia",
}

export const INTAKE_CHANNEL_LABELS: Record<IntakeChannel, string> = {
  web: "Web",
  excel: "Excel",
  email: "Email",
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> }

export function fieldErrorsFromZod(
  issues: { path: PropertyKey[]; message: string }[],
) {
  const fieldErrors: Record<string, string> = {}
  for (const issue of issues) {
    const key = issue.path[0]
    if (typeof key === "string" && !fieldErrors[key]) {
      fieldErrors[key] = issue.message
    }
  }
  return fieldErrors
}

export function failure(error: string, fieldErrors?: Record<string, string>): ActionResult<never> {
  return { ok: false, error, fieldErrors }
}
