"use client"

import { useState } from "react"
import { Download } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { billingExportQuery, type BillingFilters } from "@/lib/admin/billing"

export function BillingExportButton({
  filters,
  disabled,
  count,
}: {
  filters: BillingFilters
  disabled?: boolean
  count: number
}) {
  const [pending, setPending] = useState(false)

  async function download() {
    setPending(true)
    try {
      const response = await fetch(billingExportQuery(filters), {
        method: "GET",
        credentials: "same-origin",
      })

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null
        toast.error(payload?.error ?? "No se pudo generar el ZIP.")
        return
      }

      const blob = await response.blob()
      const disposition = response.headers.get("Content-Disposition")
      const matched = /filename="([^"]+)"/.exec(disposition ?? "")
      const filename = matched?.[1] ?? "comprobantes.zip"
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = objectUrl
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(objectUrl)

      const missing = Number(response.headers.get("X-Billing-Missing") ?? "0")
      const truncated = response.headers.get("X-Billing-Truncated") === "1"
      if (missing > 0 || truncated) {
        toast.warning(
          [
            missing > 0 ? `${missing} PDF no estaban en Storage.` : null,
            truncated ? "Se alcanzó el límite de exportación." : null,
            "Revisá resumen.csv y los avisos dentro del ZIP.",
          ]
            .filter(Boolean)
            .join(" "),
        )
      } else {
        toast.success(`ZIP listo con ${count} comprobantes`)
      }
    } catch {
      toast.error("Hubo un problema de red al generar el ZIP.")
    } finally {
      setPending(false)
    }
  }

  return (
    <Button type="button" disabled={disabled || pending || count === 0} onClick={download}>
      <Download />
      {pending ? "Generando ZIP…" : `Descargar ZIP (${count})`}
    </Button>
  )
}
