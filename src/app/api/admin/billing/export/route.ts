import { NextResponse } from "next/server"
import { requireApiUser } from "@/lib/admin/api-auth"
import {
  billingFiltersReady,
  billingZipDownloadName,
  parseBillingFilters,
} from "@/lib/admin/billing"
import { buildBillingZip } from "@/lib/admin/billing-zip"

export async function GET(request: Request) {
  const auth = await requireApiUser()
  if (!auth.ok) return auth.response

  const url = new URL(request.url)
  const filters = parseBillingFilters(Object.fromEntries(url.searchParams.entries()))

  if (!billingFiltersReady(filters)) {
    return NextResponse.json(
      { error: "Elegí un rango de fechas (desde y hasta) para exportar." },
      { status: 400 },
    )
  }

  const result = await buildBillingZip(auth.supabase, filters)
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  const filename = billingZipDownloadName(filters)
  return new NextResponse(Buffer.from(result.bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
      "X-Billing-Included": String(result.included),
      "X-Billing-Missing": String(result.missing.length),
      "X-Billing-Truncated": result.truncated ? "1" : "0",
    },
  })
}
