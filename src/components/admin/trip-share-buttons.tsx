"use client"

import { useState } from "react"
import { Check, Copy, MessageCircle } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { tripPublicPath, whatsappHref, whatsappTripMessage } from "@/lib/trips"

const localDemo = process.env.NEXT_PUBLIC_NEX_ART_LOCAL_DEMO === "1"
const publicDemo = process.env.NEXT_PUBLIC_NEX_ART_DEMO_PUBLIC === "1"

export function TripShareButtons({
  token,
  patientName,
  scheduledAt,
  phone,
  driverAccess,
}: {
  token: string
  patientName: string
  scheduledAt?: string | null
  phone?: string | null
  driverAccess?: string | null
}) {
  const [copied, setCopied] = useState(false)
  const message = whatsappTripMessage(patientName, token, scheduledAt, driverAccess)

  async function copy() {
    await navigator.clipboard.writeText(message)
    setCopied(true)
    toast.success("Mensaje para el chofer copiado")
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="flex gap-1">
      {localDemo ? (
        <Link
          href={tripPublicPath(token)}
          target="_blank"
          rel="noreferrer"
          className="self-center whitespace-nowrap px-2 text-sm underline"
        >
          Abrir firma
        </Link>
      ) : null}
      <Button type="button" variant="outline" size="icon-sm" onClick={copy} title="Copiar mensaje para el chofer">
        {copied ? <Check /> : <Copy />}
        <span className="sr-only">Copiar mensaje para {patientName}</span>
      </Button>
      {!localDemo || publicDemo ? (
        <Button
          variant="outline"
          size="icon-sm"
          render={<a href={whatsappHref(message, phone)} target="_blank" rel="noreferrer" />}
          title="Enviar por WhatsApp"
        >
          <MessageCircle />
          <span className="sr-only">WhatsApp</span>
        </Button>
      ) : null}
    </div>
  )
}
