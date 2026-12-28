export const PATIENT_PHONE_ERROR = "El teléfono tiene que tener al menos 6 números y hasta 40 caracteres."

export function isValidPatientPhone(value: string) {
  return value.length <= 40 && value.replace(/\D/g, "").length >= 6
}

/** Si cargaron dos números ("11… / 11…"), los botones usan el primero. */
function firstNumber(phone: string) {
  return phone.split(/[/;,]|\s[yo]\s/i)[0].trim()
}

export function patientCallHref(phone: string) {
  const number = firstNumber(phone)
  const digits = number.replace(/\D/g, "")
  return digits.length >= 6 ? `tel:${number.startsWith("+") ? "+" : ""}${digits}` : null
}

/**
 * WhatsApp necesita 54 9 + área + número, sin el 0 ni el 15.
 * Devuelve null si falta la característica: adivinarla abriría el chat de otra persona.
 */
export function patientWhatsappHref(phone: string, message: string) {
  const number = firstNumber(phone)
  const digits = number.replace(/\D/g, "").replace(/^00/, "")
  const hasCountry = digits.startsWith("54") && digits.length >= 12
  let local = hasCountry ? digits.slice(2) : digits
  if (local.length === 11 && local.startsWith("9")) local = local.slice(1)
  local = local.replace(/^0/, "")
  if (local.length === 12) local = local.replace(/^(11|[23]\d{2,3})15/, "$1")

  const text = encodeURIComponent(message)
  if (/^(?:11|[23]\d)\d{8}$/.test(local)) return `https://wa.me/549${local}?text=${text}`
  if (number.startsWith("+") && !digits.startsWith("54") && digits.length >= 8) {
    return `https://wa.me/${digits}?text=${text}`
  }
  return null
}
