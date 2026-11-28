import { Ban, FileWarning } from "lucide-react"

export function InvalidTokenState() {
  return (
    <div className="rounded-2xl border-2 border-neutral-900 bg-white px-4 py-6">
      <div className="flex items-start gap-3">
        <FileWarning className="mt-0.5 size-6 shrink-0" aria-hidden />
        <div className="grid gap-2">
          <h1 className="text-xl font-semibold tracking-tight">
            Comprobante no encontrado o enlace inválido
          </h1>
          <p className="text-sm leading-6 text-neutral-600">
            Revisá el mensaje que te enviaron. Si el enlace está incompleto o viejo, pedile uno nuevo
            a quien organiza el traslado.
          </p>
        </div>
      </div>
    </div>
  )
}

export function CancelledTripState() {
  return (
    <div className="rounded-2xl border-2 border-red-800 bg-red-50 px-4 py-5 text-red-950">
      <div className="flex items-start gap-3">
        <Ban className="mt-0.5 size-6 shrink-0" aria-hidden />
        <div className="grid gap-1">
          <h1 className="text-xl font-semibold tracking-tight">Traslado cancelado</h1>
          <p className="text-sm leading-6">
            Este viaje no se puede firmar. Si necesitás un comprobante, contactá a la mesa de
            operaciones.
          </p>
        </div>
      </div>
    </div>
  )
}

export function MissingTemplateNotice() {
  return (
    <p className="rounded-xl border-2 border-amber-700 bg-amber-50 px-3 py-2 text-sm text-amber-950">
      La ART todavía no tiene plantilla PDF. Se puede firmar recién cuando el administrador la suba.
    </p>
  )
}
