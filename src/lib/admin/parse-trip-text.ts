import { normalizeDni, normalizeHeader } from "@/lib/admin/normalize"
import { isValidPatientPhone } from "@/lib/patient-phone"
import type { ManualTripModality } from "@/lib/constants"
import { argentinaDateParts, argentinaLocalInputToIso, pad, parseArgentinaDateTimeText } from "@/lib/datetime"

const aliases = {
  patient_name: ["apellido y nombre", "nombre y apellido", "nombre del paciente", "paciente", "afiliado", "nombre"],
  patient_dni: ["dni del paciente", "dni/cuil/cuit", "dni cuil cuit", "número de documento", "dni", "documento", "cuil", "cuit"],
  patient_phone: ["teléfono del paciente", "telefono del paciente", "teléfono", "telefono", "tel.", "tel", "celular", "cel.", "cel", "whatsapp"],
  claim_number: ["nº de siniestro", "n° de siniestro", "número de siniestro", "nro de siniestro", "nro siniestro", "siniestro", "expediente"],
  order_number: ["nº de orden", "n° de orden", "número de orden", "nro de orden", "nro orden", "orden", "nro traslado", "nro. traslado"],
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
export type TripTextFields = Partial<Record<TextField, string>> & {
  include_item?: "1"
  return_order_number?: string
}

type RadGridLeg = "ida" | "vuelta" | "otro"

type RadGridRow = {
  order_number: string
  claim_number: string
  patient_name: string
  scheduled_local: string
  origin_address: string
  destination_address: string
  leg: RadGridLeg
}

const labels = new Map(
  Object.entries(aliases).flatMap(([key, names]) => names.map((name) => [normalizeHeader(name), key as Label] as const)),
)
const labelSource = Object.values(aliases).flat().sort((a, b) => b.length - a.length)
  .map((label) => label.replace(/\s+/g, "[ \\t]+")).join("|")
const dateSource = String.raw`(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{4}|\d{1,2}\s+de\s+\p{L}+\s+de\s+\d{4})`
const radGridOrder = String.raw`\d{1,3}(?:\.\d{3})+|\d{6,10}`
const radGridEstado = String.raw`Despachado(?:-\w+)?|Pendiente(?:-\w+)?|Aceptado(?:-\w+)?|Cancelado(?:-\w+)?|Finalizado(?:-\w+)?|Asignado(?:-\w+)?`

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

function readPhone(value: string) {
  const phone = /^[+(\d][\d ()+./-]*/.exec(value)?.[0].replace(/[ (+./-]+$/, "")
  return phone && isValidPatientPhone(phone) ? phone : undefined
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
  if (!day) return undefined
  const value = time ? `${day}T${time}` : `${day}T00:00`
  return argentinaLocalInputToIso(value) ? value : undefined
}

function localDateTimeFromText(value: string) {
  const iso = parseArgentinaDateTimeText(value)
  if (!iso) return undefined
  const parts = argentinaDateParts(iso)
  if (!parts) return undefined
  const clock = readTime(value)
  return localDateTime(parts.ymd, clock)
}

function composeAddress(street: string, number: string, locality: string) {
  const streetPart = [street.trim(), number.trim()].filter(Boolean).join(" ").trim()
  return [streetPart, locality.trim()].filter(Boolean).join(", ")
}

function parseLeg(value: string): RadGridLeg {
  const key = normalizeHeader(value)
  if (key === "ida") return "ida"
  if (key === "vuelta" || key === "retorno" || key === "regreso") return "vuelta"
  return "otro"
}

/** Filas pegadas desde RadGrid / Excel HTML (tabs o texto corrido). */
function parseRadGridRows(text: string): RadGridRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\u00a0/g, " ").trim())
    .filter(Boolean)

  const rows: RadGridRow[] = []
  for (const line of lines) {
    if (/^nro\.?\s*traslado\b/i.test(line) || /\baccidentado\b/i.test(line)) continue
    const parsed = parseRadGridTabRow(line) ?? parseRadGridLooseRow(line)
    if (parsed) rows.push(parsed)
  }
  return rows
}

function parseRadGridTabRow(line: string): RadGridRow | null {
  if (!line.includes("\t")) return null
  const raw = line.split("\t").map((cell) => cell.trim())
  let start = 0
  while (start < raw.length && !raw[start]) start += 1
  const cols = raw.slice(start)
  if (cols.length < 15) return null
  if (!isRadGridOrder(cols[0]) || !/^\d{6,20}$/.test(cols[1].replace(/\D/g, ""))) return null

  const scheduled = localDateTimeFromText(cols[3])
  if (!scheduled) return null

  const origin = composeAddress(cols[5] ?? "", cols[6] ?? "", cols[12] ?? "")
  const destination = composeAddress(cols[14] ?? "", cols[15] ?? "", cols[21] ?? "")
  if (!cols[2]?.trim() || !origin || !destination) return null

  return {
    order_number: cols[0],
    claim_number: cols[1],
    patient_name: cols[2].trim(),
    scheduled_local: scheduled,
    origin_address: origin,
    destination_address: destination,
    leg: parseLeg(cols[23] ?? ""),
  }
}

function parseRadGridLooseRow(line: string): RadGridRow | null {
  const match = new RegExp(
    String.raw`^(${radGridOrder})\s+(\d{6,20})\s+([\p{L}][\p{L} .’'\-]*?,\s*[\p{L} .’'\-]+?)\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}:\d{2})\s+(\S+)\s+(.+?)\s+(${radGridEstado})\s+(.+?)\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}:\d{2})\s+(Ida|Vuelta|Retorno|Regreso)\b`,
    "iu",
  ).exec(line)
  if (!match) return null

  const scheduled = localDateTime(toYmd(match[4]), normalizeClock(match[5]))
  if (!scheduled) return null

  const origin = parseRadGridPlace(match[7])
  const destination = parseRadGridPlace(match[9])
  if (!origin || !destination) return null

  return {
    order_number: match[1],
    claim_number: match[2],
    patient_name: match[3].replace(/\s+/g, " ").trim(),
    scheduled_local: scheduled,
    origin_address: origin,
    destination_address: destination,
    leg: parseLeg(match[12]),
  }
}

function parseRadGridPlace(blob: string) {
  const text = blob.replace(/\s+/g, " ").trim()
  if (!text) return undefined

  // El id de localidad es el último código de 4–6 dígitos (no el nº de puerta).
  const idMatches = [...text.matchAll(/\s(\d{4,6})(?=\s)/g)]
  const lastId = idMatches.at(-1)
  if (!lastId || lastId.index == null) {
    const onlyNumber = /^(.+)\s+(\d{1,5})$/u.exec(text)
    if (onlyNumber) return composeAddress(onlyNumber[1], onlyNumber[2], "")
    return text
  }

  const locality = text.slice(lastId.index + lastId[0].length).trim()
  const before = text.slice(0, lastId.index).trim()

  // Nº de puerta: último número de 3–5 dígitos (evita "Manzana 31" / "Casa 2").
  const withEntre = /^(.+)\s+(\d{3,5})\s+(.+)$/u.exec(before)
  if (withEntre) return composeAddress(withEntre[1], withEntre[2], locality)

  const simple = /^(.+)\s+(\d{3,5})$/u.exec(before)
  if (simple) return composeAddress(simple[1], simple[2], locality)

  return composeAddress(before, "", locality) || text
}

function isRadGridOrder(value: string) {
  return new RegExp(String.raw`^(?:${radGridOrder})$`).test(value.trim())
}

function toYmd(date: string) {
  const iso = parseArgentinaDateTimeText(date)
  return iso ? argentinaDateParts(iso)?.ymd : undefined
}

function normalizeClock(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim())
  if (!match) return undefined
  return `${pad(Number(match[1]))}:${match[2]}`
}

function fieldsFromRadGrid(rows: RadGridRow[]): {
  fields: TripTextFields
  modality?: ManualTripModality
  multiplePatients: boolean
} | null {
  if (!rows.length) return null

  const names = new Set(rows.map((row) => normalizeHeader(row.patient_name)))
  if (names.size > 1) {
    return { fields: {}, multiplePatients: true }
  }

  const ida = rows.find((row) => row.leg === "ida")
  const vuelta = rows.find((row) => row.leg === "vuelta")
  const primary = ida ?? rows[0]

  if (ida && vuelta) {
    const sameDay =
      (ida.scheduled_local.slice(0, 10) || "") === (vuelta.scheduled_local.slice(0, 10) || "")
    return {
      fields: {
        patient_name: ida.patient_name,
        claim_number: ida.claim_number,
        order_number: ida.order_number,
        return_order_number: vuelta.order_number,
        origin_address: ida.origin_address,
        destination_address: ida.destination_address,
        scheduled_local: ida.scheduled_local,
        return_local: vuelta.scheduled_local,
      },
      // Mismo día → un enlace con dos firmas (ida + retorno).
      modality: sameDay ? "ida_retorno" : "ida_retorno_separado",
      multiplePatients: false,
    }
  }

  return {
    fields: {
      patient_name: primary.patient_name,
      claim_number: primary.claim_number,
      order_number: primary.order_number,
      origin_address: primary.origin_address,
      destination_address: primary.destination_address,
      scheduled_local: primary.scheduled_local,
    },
    modality: primary.leg === "vuelta" ? "solo_retorno" : "solo_ida",
    multiplePatients: false,
  }
}

export function parseTripText(source: string) {
  const text = source.replace(/\u00a0/g, " ").slice(0, 12_000)

  const radGrid = fieldsFromRadGrid(parseRadGridRows(text))
  if (radGrid?.multiplePatients) {
    return {
      fields: {},
      modality: undefined,
      artName: null,
      artCuit: null,
      multiplePatients: true,
    }
  }
  if (radGrid && (radGrid.fields.patient_name || radGrid.fields.origin_address)) {
    return {
      fields: radGrid.fields,
      modality: radGrid.modality,
      artName: null,
      artCuit: null,
      multiplePatients: false,
    }
  }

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
    patient_phone: values.patient_phone ? readPhone(values.patient_phone) : undefined,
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
    : returnTime || /\bida\s+y\s+(?:vuelta|retorno|regreso)\b/i.test(text)
      // Mismo día → un enlace con dos firmas, igual que en la grilla.
      ? returnDay === scheduledDay ? "ida_retorno" : "ida_retorno_separado"
    : undefined

  return {
    fields,
    modality,
    artName: values.art?.replace(/\.$/, "") ?? null,
    artCuit: values.art_cuit ? normalizeDni(values.art_cuit) : null,
    multiplePatients,
  }
}
