import { z } from "zod"
import { sanitizeSearch } from "@/lib/admin/normalize"
import { argentinaDateParts, argentinaMonthRange } from "@/lib/datetime"

export const BILLING_PAGE_SIZE = 50
export const BILLING_EXPORT_LIMIT = 1000

export type BillingFilters = {
  artId: string
  from: string
  to: string
  q: string
  page: number
}

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? ""
}

export function parseBillingFilters(
  params: Record<string, string | string[] | undefined>,
): BillingFilters {
  const artId = first(params.art)
  let from = first(params.from)
  let to = first(params.to)
  const month = first(params.month)

  // Si eligieron mes rápido y no hay desde/hasta, se completa el mes entero.
  // Si también mandan desde/hasta, prevalece el rango manual.
  if ((!from || !to) && /^\d{4}-\d{2}$/.test(month)) {
    const range = argentinaMonthRange(month)
    if (range) {
      from = from || range.from
      to = to || range.to
    }
  }

  const page = Number.parseInt(first(params.page) || "1", 10)

  return {
    artId: z.uuid().safeParse(artId).success ? artId : "",
    from: /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : "",
    to: /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : "",
    q: sanitizeSearch(first(params.q)),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  }
}

export function billingFilterQuery(filters: BillingFilters, page = filters.page) {
  const params = new URLSearchParams()
  if (filters.artId) params.set("art", filters.artId)
  if (filters.from) params.set("from", filters.from)
  if (filters.to) params.set("to", filters.to)
  if (filters.q) params.set("q", filters.q)
  if (page > 1) params.set("page", String(page))
  const query = params.toString()
  return query ? `/admin/billing?${query}` : "/admin/billing"
}

export function billingExportQuery(filters: BillingFilters) {
  const params = new URLSearchParams()
  if (filters.artId) params.set("art", filters.artId)
  if (filters.from) params.set("from", filters.from)
  if (filters.to) params.set("to", filters.to)
  if (filters.q) params.set("q", filters.q)
  return `/api/admin/billing/export?${params.toString()}`
}

export function billingFiltersReady(filters: Pick<BillingFilters, "from" | "to">) {
  return Boolean(filters.from && filters.to)
}

export function sanitizeFilePart(value: string, max = 48) {
  const cleaned = value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
  return (cleaned || "sin_dato").slice(0, max)
}

export function voucherZipEntryName(input: {
  artName: string
  signedAt: string
  patientName: string
  claimNumber: string
  tripId: string
}) {
  const date = argentinaDateParts(input.signedAt)?.ymd ?? "fecha"
  const patient = sanitizeFilePart(input.patientName)
  const claim = sanitizeFilePart(input.claimNumber, 32)
  const id = sanitizeFilePart(input.tripId.slice(0, 8), 8)
  const folder = sanitizeFilePart(input.artName, 64)
  return `${folder}/${date}_${patient}_${claim}_${id}.pdf`
}

export function billingZipDownloadName(filters: BillingFilters) {
  const art = filters.artId ? "art" : "todas"
  const from = filters.from || "inicio"
  const to = filters.to || "fin"
  return `comprobantes_${art}_${from}_${to}.zip`
}

export function csvEscape(value: string | null | undefined) {
  const text = value ?? ""
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}
