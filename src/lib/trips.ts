import { getAppUrl } from "@/lib/env"

export function tripPublicPath(token: string) {
  return `/v/${token}`
}

export function tripPublicUrl(token: string) {
  return `${getAppUrl()}${tripPublicPath(token)}`
}

export function whatsappTripMessage(patientName: string, token: string) {
  const url = tripPublicUrl(token)
  return `Hola. Te compartimos el traslado de ${patientName}. Pedile al paciente que firme en este enlace: ${url}`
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
