"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { saveArtCoordinates } from "@/app/admin/actions/arts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  DEFAULT_COORDINATES_CONFIG,
  coordinatesConfigSchema,
  type CoordinatesConfig,
  type PdfImageField,
  type PdfTextField,
} from "@/lib/pdf/coordinates"

type EditableFieldKey = Exclude<keyof CoordinatesConfig, "section_offsets">

const fields: { key: EditableFieldKey; label: string; image?: boolean }[] = [
  { key: "order_number", label: "N° de orden" },
  { key: "item", label: "Ítem / tramo" },
  { key: "time", label: "Hora ida" },
  { key: "return_time", label: "Hora retorno" },
  { key: "claim_number", label: "N° de siniestro" },
  { key: "date", label: "Fecha del traslado" },
  { key: "patient_name", label: "Apellido y nombre" },
  { key: "dni", label: "DNI / CUIL" },
  { key: "origin", label: "Origen" },
  { key: "destination", label: "Destino" },
  { key: "signature_img", label: "Firma del paciente", image: true },
  { key: "clarification", label: "Aclaración firma" },
  { key: "signer_dni", label: "DNI firmante (acompañante)" },
  { key: "timestamp", label: "Fecha/hora de firma" },
  { key: "gps", label: "GPS" },
]

function initialConfig(value: unknown): CoordinatesConfig {
  const parsed = coordinatesConfigSchema.safeParse(value)
  if (!parsed.success) return DEFAULT_COORDINATES_CONFIG
  return {
    ...DEFAULT_COORDINATES_CONFIG,
    ...parsed.data,
    order_number: parsed.data.order_number ?? DEFAULT_COORDINATES_CONFIG.order_number,
    item: parsed.data.item ?? DEFAULT_COORDINATES_CONFIG.item,
    time: parsed.data.time ?? DEFAULT_COORDINATES_CONFIG.time,
    return_time: parsed.data.return_time ?? DEFAULT_COORDINATES_CONFIG.return_time,
    signer_dni: parsed.data.signer_dni ?? DEFAULT_COORDINATES_CONFIG.signer_dni,
    gps: parsed.data.gps ?? DEFAULT_COORDINATES_CONFIG.gps,
    section_offsets:
      parsed.data.section_offsets ?? DEFAULT_COORDINATES_CONFIG.section_offsets,
  }
}

export function CoordinatesEditor({ artId, value }: { artId: string; value: unknown }) {
  const [config, setConfig] = useState<CoordinatesConfig>(() => initialConfig(value))
  const [jsonText, setJsonText] = useState(() => JSON.stringify(initialConfig(value), null, 2))
  const [jsonError, setJsonError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const parsed = coordinatesConfigSchema.safeParse(config)

  function updateTextField(key: EditableFieldKey, patch: Partial<PdfTextField>) {
    setConfig((current) => {
      const field = current[key]
      if (!field || Array.isArray(field) || "width" in field) return current
      const next = { ...current, [key]: { ...field, ...patch } }
      setJsonText(JSON.stringify(next, null, 2))
      setJsonError(null)
      return next
    })
  }

  function updateImage(patch: Partial<PdfImageField>) {
    setConfig((current) => {
      const next = { ...current, signature_img: { ...current.signature_img, ...patch } }
      setJsonText(JSON.stringify(next, null, 2))
      setJsonError(null)
      return next
    })
  }

  function onJson(text: string) {
    setJsonText(text)
    const result = coordinatesConfigSchema.safeParse(safeJson(text))
    if (!result.success) {
      setJsonError("El JSON no coincide con el formato de coordenadas.")
      return
    }
    setJsonError(null)
    setConfig({
      ...DEFAULT_COORDINATES_CONFIG,
      ...result.data,
      order_number: result.data.order_number ?? DEFAULT_COORDINATES_CONFIG.order_number,
      item: result.data.item ?? DEFAULT_COORDINATES_CONFIG.item,
      time: result.data.time ?? DEFAULT_COORDINATES_CONFIG.time,
      return_time: result.data.return_time ?? DEFAULT_COORDINATES_CONFIG.return_time,
      signer_dni: result.data.signer_dni ?? DEFAULT_COORDINATES_CONFIG.signer_dni,
      gps: result.data.gps ?? DEFAULT_COORDINATES_CONFIG.gps,
      section_offsets:
        result.data.section_offsets ?? DEFAULT_COORDINATES_CONFIG.section_offsets,
    })
  }

  function save() {
    const result = coordinatesConfigSchema.safeParse(safeJson(jsonText))
    if (!result.success) {
      setJsonError("Corregí el JSON antes de guardar.")
      return
    }
    startTransition(async () => {
      const response = await saveArtCoordinates(artId, result.data)
      if (!response.ok) {
        toast.error(response.error)
        return
      }
      toast.success("Coordenadas guardadas")
    })
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        Origen abajo a la izquierda, en puntos PDF. A4 = 595 × 842. El preset del voucher
        triplicado usa `section_offsets: [0, -280, -561]` para estampar las tres copias.
      </p>
      <div className="grid gap-3">
        {fields.map((field) => {
          if (field.image) {
            const image = config.signature_img
            return (
              <CoordinateRow key={field.key} label={field.label}>
                <NumberInput label="X" value={image.x} onChange={(next) => updateImage({ x: next })} />
                <NumberInput label="Y" value={image.y} onChange={(next) => updateImage({ y: next })} />
                <NumberInput label="Ancho" value={image.width} onChange={(next) => updateImage({ width: next })} />
                <NumberInput label="Alto" value={image.height} onChange={(next) => updateImage({ height: next })} />
              </CoordinateRow>
            )
          }

          const point = config[field.key]
          if (!point || Array.isArray(point) || "width" in point) return null
          return (
            <CoordinateRow key={field.key} label={field.label}>
              <NumberInput label="X" value={point.x} onChange={(next) => updateTextField(field.key, { x: next })} />
              <NumberInput label="Y" value={point.y} onChange={(next) => updateTextField(field.key, { y: next })} />
              <NumberInput
                label="Tamaño"
                value={point.size ?? 9}
                onChange={(next) => updateTextField(field.key, { size: next })}
              />
            </CoordinateRow>
          )
        })}
      </div>
      <Textarea
        value={jsonText}
        onChange={(event) => onJson(event.target.value)}
        className="min-h-56 font-mono text-xs"
        spellCheck={false}
        aria-label="JSON de coordenadas"
      />
      {jsonError ? <p className="text-sm text-destructive">{jsonError}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={save} disabled={pending || !parsed.success || Boolean(jsonError)}>
          {pending ? "Guardando…" : "Guardar coordenadas"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setConfig(DEFAULT_COORDINATES_CONFIG)
            setJsonText(JSON.stringify(DEFAULT_COORDINATES_CONFIG, null, 2))
            setJsonError(null)
          }}
        >
          Restaurar valores iniciales
        </Button>
      </div>
    </div>
  )
}

function CoordinateRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2 border-b pb-3 sm:grid-cols-[180px_1fr] sm:items-center">
      <p className="text-sm font-medium">{label}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{children}</div>
    </div>
  )
}

function NumberInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="grid gap-1 text-xs text-muted-foreground">
      {label}
      <Input
        type="number"
        step="1"
        value={Number.isFinite(value) ? value : 0}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

function safeJson(text: string) {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}
