export function digitsOnly(value: string) {
  return value.replace(/\D/g, "")
}

export function isValidCuit(cuit: string) {
  if (!/^\d{11}$/.test(cuit)) return false

  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const numbers = cuit.split("").map(Number)
  const sum = weights.reduce((total, weight, index) => total + weight * numbers[index], 0)
  const mod = 11 - (sum % 11)
  const check = mod === 11 ? 0 : mod === 10 ? 9 : mod

  return check === numbers[10]
}

export function normalizeCuit(value: string) {
  const digits = digitsOnly(value)
  if (!digits) return null
  return digits
}

export function formatCuit(cuit: string | null) {
  if (!cuit) return "—"
  if (!/^\d{11}$/.test(cuit)) return cuit
  return `${cuit.slice(0, 2)}-${cuit.slice(2, 10)}-${cuit.slice(10)}`
}

export function normalizeDni(value: string) {
  return digitsOnly(value)
}

export function normalizeHeader(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

export function sanitizeSearch(value: string) {
  return value.replace(/[%_,()*\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80)
}
