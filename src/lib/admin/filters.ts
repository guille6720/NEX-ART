import { INTAKE_CHANNELS, TRIP_PAGE_SIZE, TRIP_STATUSES } from "@/lib/constants"
import { isTripStatus } from "@/lib/admin/schemas"
import { sanitizeSearch } from "@/lib/admin/normalize"
import { z } from "zod"
import type { IntakeChannel } from "@/types/database"

export type TripFilters = {
  q: string
  status: (typeof TRIP_STATUSES)[number] | ""
  canal: IntakeChannel | ""
  artId: string
  from: string
  to: string
  page: number
}

function isIntakeChannel(value: string): value is IntakeChannel {
  return INTAKE_CHANNELS.some((channel) => channel === value)
}

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? ""
}

export function parseTripFilters(
  params: Record<string, string | string[] | undefined>,
): TripFilters {
  const statusValue = first(params.status)
  const artId = first(params.art)
  const from = first(params.from)
  const to = first(params.to)
  const page = Number.parseInt(first(params.page) || "1", 10)

  const canalValue = first(params.canal)

  return {
    q: sanitizeSearch(first(params.q)),
    status: isTripStatus(statusValue) ? statusValue : "",
    canal: isIntakeChannel(canalValue) ? canalValue : "",
    artId: z.uuid().safeParse(artId).success ? artId : "",
    from: /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : "",
    to: /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : "",
    page: Number.isFinite(page) && page > 0 ? page : 1,
  }
}

export function tripFilterQuery(filters: TripFilters, page = filters.page) {
  const params = new URLSearchParams()
  if (filters.q) params.set("q", filters.q)
  if (filters.status) params.set("status", filters.status)
  if (filters.canal) params.set("canal", filters.canal)
  if (filters.artId) params.set("art", filters.artId)
  if (filters.from) params.set("from", filters.from)
  if (filters.to) params.set("to", filters.to)
  if (page > 1) params.set("page", String(page))
  const query = params.toString()
  return query ? `/admin?${query}` : "/admin"
}

export { TRIP_PAGE_SIZE }
