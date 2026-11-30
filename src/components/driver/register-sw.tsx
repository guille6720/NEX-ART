"use client"

import { useEffect } from "react"

export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return
    void navigator.serviceWorker.register("/sw.js").catch(() => {
      // Sin SW la app igual funciona; solo no se ofrece "instalar" en algunos navegadores.
    })
  }, [])

  return null
}
