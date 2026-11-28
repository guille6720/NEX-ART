import { EMAIL_PAGE_SIZE } from "@/lib/constants"
import { EMAIL_INTAKE_STATUSES, type EmailIntakeStatus } from "@/lib/email/schema"

export type EmailFilters = {
  status: EmailIntakeStatus | ""
  page: number
}

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? ""
}

function isEmailStatus(value: string): value is EmailIntakeStatus {
  return EMAIL_INTAKE_STATUSES.some((status) => status === value)
}

export function parseEmailFilters(
  params: Record<string, string | string[] | undefined>,
): EmailFilters {
  const statusValue = first(params.status)
  const page = Number.parseInt(first(params.page) || "1", 10)

  return {
    status: isEmailStatus(statusValue) ? statusValue : "",
    page: Number.isFinite(page) && page > 0 ? page : 1,
  }
}

export function emailFilterQuery(filters: EmailFilters, page = filters.page) {
  const params = new URLSearchParams()
  if (filters.status) params.set("status", filters.status)
  if (page > 1) params.set("page", String(page))
  const query = params.toString()
  return query ? `/admin/email?${query}` : "/admin/email"
}

export { EMAIL_PAGE_SIZE }
