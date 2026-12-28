"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export function InstallHint() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && Boolean((navigator as { standalone?: boolean }).standalone))
    if (standalone) {
      setInstalled(true)
      return
    }

    function onPrompt(event: Event) {
      event.preventDefault()
      setDeferred(event as BeforeInstallPromptEvent)
    }
    window.addEventListener("beforeinstallprompt", onPrompt)
    return () => window.removeEventListener("beforeinstallprompt", onPrompt)
  }, [])

  if (installed) return null

  return (
    <div className="rounded-2xl border bg-card px-4 py-3 text-sm shadow-sm">
      <p className="font-semibold">Instalá la app en el celular</p>
      <p className="mt-1 text-sm leading-5 text-muted-foreground">
        En Android: menú del navegador → “Instalar app” o “Agregar a pantalla de inicio”. En iPhone:
        Compartir → “Agregar a pantalla de inicio”.
      </p>
      {deferred ? (
        <Button
          type="button"
          className="mt-3 h-11 w-full"
          onClick={async () => {
            await deferred.prompt()
            const choice = await deferred.userChoice
            if (choice.outcome === "accepted") setInstalled(true)
            setDeferred(null)
          }}
        >
          Instalar ahora
        </Button>
      ) : null}
    </div>
  )
}
