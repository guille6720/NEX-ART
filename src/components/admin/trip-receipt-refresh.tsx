"use client"

import { useEffect, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

export function TripReceiptRefresh({ watching }: { watching: boolean }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    if (!watching) return
    function refresh() {
      if (document.visibilityState === "visible") startTransition(() => router.refresh())
    }
    const interval = window.setInterval(refresh, 20_000)
    window.addEventListener("focus", refresh)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener("focus", refresh)
    }
  }, [router, watching])

  return (
    <Button type="button" variant="outline" disabled={pending}
      onClick={() => startTransition(() => router.refresh())}>
      {pending ? "Actualizando…" : "Actualizar"}
    </Button>
  )
}
