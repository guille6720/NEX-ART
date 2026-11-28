"use client"

import { Button } from "@/components/ui/button"

export default function AdminError({
  error,
  reset,
}: {
  error: Error
  reset: () => void
}) {
  return (
    <div className="grid max-w-lg gap-3 rounded-xl border bg-card p-4">
      <h1 className="text-base font-medium">No se pudo cargar el panel</h1>
      <p className="text-sm text-muted-foreground">{error.message}</p>
      <div>
        <Button type="button" variant="outline" onClick={reset}>
          Reintentar
        </Button>
      </div>
    </div>
  )
}
