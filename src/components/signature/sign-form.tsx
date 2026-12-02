"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { SignaturePad, type SignaturePadHandle } from "@/components/signature/signature-pad"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { SignerRelation } from "@/types/database"

const localDemo = process.env.NEXT_PUBLIC_NEX_ART_LOCAL_DEMO === "1"

export function SignForm({
  token,
  revision,
  patientName,
  patientDni,
  dualSignatures = false,
  outboundLabel = "Ida",
  returnLabel = "Retorno",
  outboundSummary,
  returnSummary,
  afterSignHref,
}: {
  token: string
  revision: number
  patientName: string
  patientDni?: string | null
  /** Ida + retorno en el mismo enlace (modality ida_retorno). */
  dualSignatures?: boolean
  outboundLabel?: string
  returnLabel?: string
  outboundSummary?: string | null
  returnSummary?: string | null
  /** Si está, navega ahí después de firmar (app del chofer). */
  afterSignHref?: string | null
}) {
  const router = useRouter()
  const outboundPadRef = useRef<SignaturePadHandle | null>(null)
  const returnPadRef = useRef<SignaturePadHandle | null>(null)
  const [relation, setRelation] = useState<SignerRelation>("titular")
  const [signerName, setSignerName] = useState(patientName)
  const [signerDni, setSignerDni] = useState("")
  const [patientDniValue, setPatientDniValue] = useState(patientDni ?? "")
  const [emptyOutbound, setEmptyOutbound] = useState(true)
  const [emptyReturn, setEmptyReturn] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function onRelationChange(next: SignerRelation) {
    setRelation(next)
    setError(null)
    if (next === "titular") {
      setSignerName(patientName)
      setSignerDni("")
    } else if (signerName === patientName) {
      setSignerName("")
    }
  }

  async function readGps() {
    if (!("geolocation" in navigator)) return null

    return new Promise<{ latitude: number; longitude: number } | null>((resolve) => {
      const timer = window.setTimeout(() => resolve(null), 4000)
      navigator.geolocation.getCurrentPosition(
        (position) => {
          window.clearTimeout(timer)
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          })
        },
        () => {
          window.clearTimeout(timer)
          resolve(null)
        },
        {
          enableHighAccuracy: false,
          timeout: 3500,
          maximumAge: 60_000,
        },
      )
    })
  }

  async function submit() {
    setError(null)
    const signature = outboundPadRef.current?.toPngDataUrl()
    if (!signature) {
      setError(`Falta la firma de ${outboundLabel.toLowerCase()}.`)
      return
    }
    const returnSignature = dualSignatures ? returnPadRef.current?.toPngDataUrl() : null
    if (dualSignatures && !returnSignature) {
      setError(`Falta la firma de ${returnLabel.toLowerCase()}.`)
      return
    }
    if (!signerName.trim()) {
      setError("Ingresá el nombre de quien firma.")
      return
    }
    if (patientDniValue.replace(/\D/g, "").length < 6) {
      setError("Ingresá o corregí el DNI del paciente.")
      return
    }
    if (relation === "familiar_acompanante" && signerDni.replace(/\D/g, "").length < 6) {
      setError("Ingresá el DNI del familiar o acompañante.")
      return
    }

    setPending(true)
    try {
      const gps = localDemo ? null : await readGps()
      const response = await fetch(`/api/trips/${token}/sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signer_relation: relation,
          trip_revision: revision,
          signer_name: signerName.trim(),
          signer_dni: relation === "familiar_acompanante" ? signerDni : null,
          patient_dni: patientDniValue,
          signature_png: signature,
          signature_png_return: dualSignatures ? returnSignature : null,
          require_return_signature: dualSignatures,
          gps,
        }),
      })

      const payload = (await response.json().catch(() => null)) as
        | { error?: string }
        | null

      if (!response.ok) {
        setError(payload?.error ?? "No se pudo guardar la firma.")
        return
      }

      if (afterSignHref) {
        router.push(afterSignHref)
        router.refresh()
        return
      }
      router.refresh()
    } catch {
      setError("Hubo un problema de red. Probá de nuevo.")
    } finally {
      setPending(false)
    }
  }

  const canSubmit = !pending && !emptyOutbound && (!dualSignatures || !emptyReturn)

  return (
    <div className="grid gap-5">
      <div className="grid gap-1.5">
        <Label htmlFor="patient_dni" className="text-neutral-900">
          DNI del paciente
        </Label>
        <Input
          id="patient_dni"
          value={patientDniValue}
          onChange={(event) => setPatientDniValue(event.target.value)}
          className="h-12 border-2 border-neutral-300 bg-white text-base"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Completá o corregí el DNI"
          required
        />
        <p className="text-xs text-neutral-500">
          Podés cargarlo o modificarlo acá si vino vacío o incorrecto.
        </p>
      </div>

      <fieldset className="grid gap-2">
        <legend className="text-sm font-semibold text-neutral-900">¿Quién firma?</legend>
        <label className="flex min-h-12 items-center gap-3 rounded-xl border-2 border-neutral-300 bg-white px-3 py-2 has-[:checked]:border-neutral-950">
          <input
            type="radio"
            name="signer_relation"
            className="size-5 accent-neutral-950"
            checked={relation === "titular"}
            onChange={() => onRelationChange("titular")}
          />
          <span className="text-sm font-medium">Firma el paciente titular</span>
        </label>
        <label className="flex min-h-12 items-center gap-3 rounded-xl border-2 border-neutral-300 bg-white px-3 py-2 has-[:checked]:border-neutral-950">
          <input
            type="radio"
            name="signer_relation"
            className="size-5 accent-neutral-950"
            checked={relation === "familiar_acompanante"}
            onChange={() => onRelationChange("familiar_acompanante")}
          />
          <span className="text-sm font-medium">Firma familiar / acompañante</span>
        </label>
      </fieldset>

      <div className="grid gap-1.5">
        <Label htmlFor="signer_name" className="text-neutral-900">
          Nombre / aclaración
        </Label>
        <Input
          id="signer_name"
          value={signerName}
          onChange={(event) => setSignerName(event.target.value)}
          className="h-12 border-2 border-neutral-300 bg-white text-base"
          autoComplete="name"
          required
        />
      </div>

      {relation === "familiar_acompanante" ? (
        <div className="grid gap-1.5">
          <Label htmlFor="signer_dni" className="text-neutral-900">
            DNI de quien firma
          </Label>
          <Input
            id="signer_dni"
            value={signerDni}
            onChange={(event) => setSignerDni(event.target.value)}
            className="h-12 border-2 border-neutral-300 bg-white text-base"
            inputMode="numeric"
            autoComplete="off"
            required
          />
        </div>
      ) : null}

      <div className="grid gap-2">
        <p className="text-sm font-semibold text-neutral-900">Firma {outboundLabel}</p>
        {outboundSummary ? (
          <p className="text-xs leading-5 text-neutral-500">{outboundSummary}</p>
        ) : null}
        <SignaturePad ref={outboundPadRef} onEmptyChange={setEmptyOutbound} />
      </div>

      {dualSignatures ? (
        <div className="grid gap-2">
          <p className="text-sm font-semibold text-neutral-900">Firma {returnLabel}</p>
          {returnSummary ? (
            <p className="text-xs leading-5 text-neutral-500">{returnSummary}</p>
          ) : null}
          <SignaturePad ref={returnPadRef} onEmptyChange={setEmptyReturn} />
        </div>
      ) : null}

      {error ? (
        <p className="rounded-xl border-2 border-red-700 bg-red-50 px-3 py-2 text-sm font-medium text-red-800">
          {error}
        </p>
      ) : null}

      <Button
        type="button"
        className="h-12 text-base"
        disabled={!canSubmit}
        onClick={submit}
      >
        {pending
          ? "Confirmando…"
          : dualSignatures
            ? "Confirmar ida y retorno"
            : "Confirmar y finalizar viaje"}
      </Button>
      {!localDemo && (
        <p className="text-xs leading-5 text-neutral-500">
          Al confirmar pedimos la ubicación del celular. Si la denegás, el viaje igual se firma.
        </p>
      )}
    </div>
  )
}
