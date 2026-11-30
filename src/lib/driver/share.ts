import { getAppUrl } from "@/lib/env"
import { driverAppPath } from "@/lib/driver/token"
import { whatsappHref } from "@/lib/trips"

export function driverAppUrl(accessToken: string) {
  return `${getAppUrl()}${driverAppPath(accessToken)}`
}

export function driverAppWhatsAppMessage(driverName: string, accessToken: string) {
  const url = driverAppUrl(accessToken)
  return [
    `Hola ${driverName}.`,
    "Esta es tu app de traslados ART.",
    "Abrila en el celular y, si el navegador lo ofrece, agregala a la pantalla de inicio.",
    `Enlace: ${url}`,
  ].join("\n")
}

export function driverAppWhatsAppHref(driverName: string, accessToken: string, phone?: string | null) {
  return whatsappHref(driverAppWhatsAppMessage(driverName, accessToken), phone)
}
