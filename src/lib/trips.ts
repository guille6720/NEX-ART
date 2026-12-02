import { argentinaIsoHasClock, formatArgentina } from "@/lib/datetime"
import { getAppUrl } from "@/lib/env"
import { driverAppPath } from "@/lib/driver/token"

export function tripPublicPath(token: string) {
  return `/v/${token}`
}

export function tripPublicUrl(token: string) {
  return `${getAppUrl()}${tripPublicPath(token)}`
}

export function whatsappTripMessage(
  patientName: string,
  token: string,
  scheduledAt?: string | null,
  driverAccess?: string | null,
) {
  const url = driverAccess
    ? `${getAppUrl()}${driverAppPath(driverAccess)}/viaje/${token}`
    : tripPublicUrl(token)
  const lines = [`Paciente: ${patientName}`]
  if (scheduledAt) {
    const withTime = argentinaIsoHasClock(scheduledAt)
    lines.push(
      `${withTime ? "Fecha y hora del traslado" : "Fecha del traslado"}: ${formatArgentina(scheduledAt, withTime)}`,
    )
  }
  lines.push(driverAccess ? `Confirmá la recepción y firmá el traslado: ${url}` : `Enlace para firmar: ${url}`)
  return lines.join("\n")
}

export function whatsappHref(message: string, phone?: string | null) {
  const text = encodeURIComponent(message)
  const digits = (phone ?? "").replace(/\D/g, "")
  const normalized =
    digits.length === 10 ? `54${digits}` : digits.startsWith("0") ? `54${digits.slice(1)}` : digits

  if (normalized.length >= 8) {
    return `https://wa.me/${normalized}?text=${text}`
  }

  return `https://wa.me/?text=${text}`
}
