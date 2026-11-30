import { normalizeDni, normalizeHeader } from "@/lib/admin/normalize"
import type { ManualTripModality } from "@/lib/constants"
import { argentinaDateParts, argentinaLocalInputToIso, pad, parseArgentinaDateTimeText } from "@/lib/datetime"

const aliases = {
  patient_name: ["apellido y nombre", "nombre y apellido", "nombre del paciente", "paciente", "afiliado", "nombre"],
  patient_dni: ["dni del paciente", "dni/cuil/cuit", "dni cuil cuit", "número de documento", "dni", "documento", "cuil", "cuit"],
  claim_number: ["nº de siniestro", "n° de siniestro", "número de siniestro", "nro de siniestro", "nro siniestro", "siniestro", "expediente"],
  order_number: ["nº de orden", "n° de orden", "número de orden", "nro de orden", "nro orden", "orden"],
  origin_address: ["domicilio de origen", "domicilio de retiro", "dirección de origen", "domicilio", "origen", "desde", "retiro"],
  destination_address: ["dirección de destino", "domicilio de destino", "destino", "hasta", "centro médico"],
  intermediate_address: ["parada intermedia", "tramo intermedio", "parada"],
  scheduled_local: ["fecha y hora de ida", "fecha y hora", "fecha/hora", "fecha de traslado", "fecha traslado", "fecha del turno", "fecha", "turno"],
  return_local: ["fecha y hora de retorno", "fecha de retorno", "hora de retorno", "hora retorno", "hora de vuelta", "retorno", "vuelta", "regreso"],
  departure_time: ["hora de ida", "hora ida", "hora de retiro", "horario de ida", "hora", "horario"],
  art: ["aseguradora", "art"],
  art_cuit: ["cuit de la art", "cuit art"],
  item: ["ítem", "item"],
} as const

type Label = keyof typeof aliases
type TextField = Exclude<Label, "art" | "art_cuit" | "departure_time" | "item">
export type TripTextFields = Partial<Record<TextField, string>> & { include_item?: "1" }

const labels = new Map(
  Object.entries(aliases).flatMap(([key, names]) => names.map((name) => [normalizeHeader(name), key as Label] as const)),
)
const labelSource = Object.values(aliases).flat().sort((a, b) => b.length - a.length)
  .map((label) => label.replace(/\s+/g, "[ \\t]+")).join("|")
const dateSource = String.raw`(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{4}|\d{1,2}\s+de\s+\p{L}+\s+de\s+\d{4})`

function takeLabeledValues(text: string) {
  const matches = [...text.matchAll(new RegExp(`(?:^|[\\s|;,])(${labelSource})(?:[ \\t]*[:=–—-][ \\t]*|[ ]*\\t[ \\t]*|[ \\t]+(?=\\d))`, "giu"))]
  const values: Partial<Record<Label, string>> = {}
  const patientNames = new Set<string>()
  const patientIds = new Set<string>()
  for (const [index, match] of matches.entries()) {
    const key = labels.get(normalizeHeader(match[1]))
    const value = text.slice(match.index! + match[0].length, matches[index + 1]?.index)
      .split(/\r?\n/)[0].trim().replace(/^[|;,]+|[|;,]+$/g, "").trim()
    if (!key || !value) continue
    if (key === "patient_name") patientNames.add(normalizeHeader(value))
    if (key === "patient_dni") {
      const dni = readDni(value)
      if (dni) patientIds.add(dni)
    }
    if (!values[key]) values[key] = value
  }
  return { values, multiplePatients: patientNames.size > 1 || patientIds.size > 1 }
}

function readDni(value: string) {
  const start = /^\s*(\d[\d. -]*\d|\d)/.exec(value)?.[1]
  const digits = start ? normalizeDni(start) : ""
  return /^\d{6,10}$/.test(digits) ? digits : undefined
}

function readDay(text: string) {
  const date = text.match(new RegExp(dateSource, "iu"))?.[0]
  const iso = date ? parseArgentinaDateTimeText(date) : null
  return iso ? argentinaDateParts(iso)?.ymd : undefined
}

function readTime(text: string) {
  const clockText = text.replace(new RegExp(dateSource, "giu"), " ")
  const clock = /(?:^|[^\d])(\d{1,2})[h:]([0-5]\d)(?!\d)/i.exec(clockText)
    ?? /\b(\d{1,2})\s*(?:hs?\.?|horas)\b/i.exec(clockText)
    ?? /^\s*(\d{1,2})\s*$/.exec(clockText)
  if (!clock || Number(clock[1]) > 23) return undefined
  return `${pad(Number(clock[1]))}:${clock[2] ?? "00"}`
}

function localDateTime(day?: string, time?: string) {
  if (!day || !time) return undefined
  const value = `${day}T${time}`
  return argentinaLocalInputToIso(value) ? value : undefined
}

export function parseTripText(source: string) {
  const text = source.replace(/\u00a0/g, " ").slice(0, 12_000)
  const { values, multiplePatients } = takeLabeledValues(text)
  const narrative = /\b(?:traslado\s+(?:de|para)|paciente)\s+([\p{L} .’'-]+?)(?=\s*[,;]\s*|\s+(?:dni|documento|desde)\b)/iu.exec(text)
  const route = /\bdesde\s+([^\n;]+?)\s+hasta\s+([^\n;]+?)(?=\s+(?:el\s+\d|para\s+el\s+\d|a\s+las\s+\d)|[,;\n]|$)/iu.exec(text)
  const rawDni = values.patient_dni ?? /\bDNI\s*[:#]?\s*([\d.\- ]{6,16})(?!\d)/i.exec(text)?.[1]
  const dni = rawDni ? readDni(rawDni) : undefined
  const selfReturn = /\bpor\s+sus\s+(?:propios\s+)?medios\b/i.test(text)
  const returnOnly = /\b(?:solo|solamente)\s+(?:el\s+)?(?:retorno|regreso|vuelta)\b/i.test(text)
  const scheduledDay = readDay(values.scheduled_local ?? text)
  const scheduledTime = readTime(values.departure_time ?? values.scheduled_local ?? text)
  const returnTime = readTime(values.return_local ?? "")
  const returnDay = readDay(values.return_local ?? "") ?? scheduledDay
  const fields: TripTextFields = {
    patient_name: values.patient_name ?? narrative?.[1].trim(),
    patient_dni: dni,
    claim_number: values.claim_number,
    order_number: values.order_number,
    origin_address: values.origin_address ?? route?.[1].trim(),
    destination_address: values.destination_address ?? route?.[2].trim(),
    intermediate_address: values.intermediate_address,
    scheduled_local: returnOnly
      ? localDateTime(returnDay, returnTime ?? scheduledTime)
      : localDateTime(scheduledDay, scheduledTime),
    return_local: selfReturn || returnOnly ? undefined : localDateTime(returnDay, returnTime),
    include_item: values.item && /^[1-3]$/.test(values.item) ? "1" : undefined,
  }
  const modality: ManualTripModality | undefined = selfReturn ? "retorno_propio"
    : returnOnly ? "solo_retorno"
    : fields.intermediate_address ? "viaje_intermedio"
    : returnTime || /\bida\s+y\s+(?:vuelta|retorno|regreso)\b/i.test(text) ? "ida_retorno_separado"
    : undefined

  return {
    fields,
    modality,
    artName: values.art?.replace(/\.$/, "") ?? null,
    artCuit: values.art_cuit ? normalizeDni(values.art_cuit) : null,
    multiplePatients,
  }
}
