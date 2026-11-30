"use client"

import { useState } from "react"
import { Check, Copy, MessageCircle, Smartphone } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { driverAppWhatsAppMessage } from "@/lib/driver/share"
import { driverAppPath } from "@/lib/driver/token"

const localDemo = process.env.NEXT_PUBLIC_NEX_ART_LOCAL_DEMO === "1"
const publicDemo = process.env.NEXT_PUBLIC_NEX_ART_DEMO_PUBLIC === "1"

export function DriverAppShare({
  name,
  accessToken,
  phone,
}: {
  name: string
  accessToken: string
  phone?: string | null
}) {
  const [copied, setCopied] = useState(false)
  const path = driverAppPath(accessToken)

  function buildMessage(origin: string) {
    return [
      `Hola ${name}.`,
      "Esta es tu app de traslados ART.",
      "Abrila en el celular y, si el navegador lo ofrece, agregala a la pantalla de inicio.",
      `Enlace: ${origin}${path}`,
    ].join("\n")
  }

  async function copy() {
    const message = buildMessage(window.location.origin)
    await navigator.clipboard.writeText(message)
    setCopied(true)
    toast.success("Link de la app del chofer copiado")
    window.setTimeout(() => setCopied(false), 1500)
  }

  function whatsappHref() {
    const text = encodeURIComponent(buildMessage(window.location.origin))
    const digits = (phone ?? "").replace(/\D/g, "")
    const normalized =
      digits.length === 10
        ? `54${digits}`
        : digits.startsWith("0")
          ? `54${digits.slice(1)}`
          : digits
    if (normalized.length >= 8) return `https://wa.me/${normalized}?text=${text}`
    return `https://wa.me/?text=${text}`
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        render={<a href={path} target="_blank" rel="noreferrer" />}
        title="Abrir app del chofer"
      >
        <Smartphone className="size-4" />
        App
      </Button>
      <Button type="button" variant="outline" size="icon-sm" onClick={copy} title="Copiar link de la app">
        {copied ? <Check /> : <Copy />}
        <span className="sr-only">Copiar link de la app</span>
      </Button>
      {!localDemo || publicDemo ? (
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          render={<a href={whatsappHref()} target="_blank" rel="noreferrer" />}
          title="Enviar app por WhatsApp"
        >
          <MessageCircle />
          <span className="sr-only">WhatsApp</span>
        </Button>
      ) : null}
    </div>
  )
}
