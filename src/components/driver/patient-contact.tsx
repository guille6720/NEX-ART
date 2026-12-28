import { MessageCircle, Phone } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { argentinaIsoHasClock, formatArgentina } from "@/lib/datetime"
import { patientCallHref, patientWhatsappHref } from "@/lib/patient-phone"
import { cn } from "cn"

/** Teléfono del paciente para coordinar el horario. No forma parte del voucher. */
export function PatientContact({ phone, scheduledAt }: { phone?: string | null; scheduledAt: string }) {
  if (!phone) return null
  const callHref = patientCallHref(phone)
  const whatsappHref = patientWhatsappHref(
    phone,
    `Hola, soy el chofer. Te escribo para coordinar el horario del traslado: ${formatArgentina(scheduledAt, argentinaIsoHasClock(scheduledAt))}`,
  )

  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted-foreground">
        Teléfono del paciente
        <span className="block text-lg font-bold break-words text-foreground">{phone}</span>
      </p>
      <div className="flex gap-2">
        {callHref ? (
          <a href={callHref} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "flex-1")}>
            <Phone aria-hidden />
            Llamar
          </a>
        ) : null}
        {whatsappHref ? (
          <a href={whatsappHref} target="_blank" rel="noreferrer"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "flex-1")}>
            <MessageCircle aria-hidden />
            WhatsApp
          </a>
        ) : null}
      </div>
    </div>
  )
}
