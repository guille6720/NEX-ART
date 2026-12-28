import { normalizeDni, normalizeCuit, normalizeHeader } from "@/lib/admin/normalize"
import { parseArgentinaDateTimeText } from "@/lib/datetime"
import { isValidPatientPhone } from "@/lib/patient-phone"
import type { ParsedTripFields } from "@/lib/email/schema"

const LABEL_ALIASES: Record<keyof Omit<ParsedTripFields, "art_name_hint" | "art_cuit_hint">, string[]> = {
  patient_name: [
    "paciente",
    "nombre paciente",
    "nombre del paciente",
    "afiliado",
    "trabajador",
    "nombre",
  ],
  patient_dni: ["dni", "documento", "nro documento", "numero de documento", "dni paciente"],
  // Solo etiquetas que nombran al paciente: "Tel:" suele ser la firma de quien manda el correo.
  patient_phone: [
    "telefono del paciente",
    "telefono paciente",
    "tel del paciente",
    "tel paciente",
    "celular del paciente",
    "celular paciente",
  ],
  claim_number: [
    "siniestro",
    "nro siniestro",
    "n siniestro",
    "numero de siniestro",
    "numero siniestro",
    "nro de siniestro",
    "expediente",
  ],
  origin_address: [
    "origen",
    "desde",
    "domicilio origen",
    "direccion origen",
    "retiro",
    "punto de retiro",
  ],
  destination_address: [
    "destino",
    "hasta",
    "domicilio destino",
    "direccion destino",
    "traslado a",
    "centro",
  ],
  scheduled_at: [
    "fecha",
    "fecha y hora",
    "fecha hora",
    "fecha del traslado",
    "fecha traslado",
    "horario",
    "dia y hora",
  ],
}

export function parseTripFieldsFromEmail(input: {
  subject: string | null
  bodyText: string
}): ParsedTripFields {
  const corpus = [input.subject ?? "", input.bodyText].filter(Boolean).join("\n")
  const lines = corpus
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  const fields: ParsedTripFields = {
    patient_name: null,
    patient_dni: null,
    patient_phone: null,
    claim_number: null,
    origin_address: null,
    destination_address: null,
    scheduled_at: null,
    art_name_hint: null,
    art_cuit_hint: null,
  }

  for (const line of lines) {
    const labeled = splitLabeledLine(line)
    if (!labeled) continue
    const field = matchAlias(labeled.label)
    if (!field || fields[field]) continue
    fields[field] = cleanValue(field, labeled.value)
  }

  if (!fields.patient_dni) {
    const dniMatch = corpus.match(/\bDNI\b[:\s#]*([0-9.\s]{6,14})/i)
    if (dniMatch) fields.patient_dni = normalizeDni(dniMatch[1])
  }

  if (!fields.claim_number) {
    const claimMatch = corpus.match(
      /\b(?:siniestro|n[°ºo.]?\s*siniestro)\b[:\s#]*([A-Za-z0-9\-\/]{3,40})/i,
    )
    if (claimMatch) fields.claim_number = claimMatch[1].trim()
  }

  if (!fields.scheduled_at) {
    for (const line of lines) {
      const date = extractDate(line)
      if (date) {
        fields.scheduled_at = date
        break
      }
    }
  }

  const cuitMatch = corpus.match(/\bCUIT\b[:\s#]*([0-9\-.\s]{11,16})/i)
  if (cuitMatch) {
    fields.art_cuit_hint = normalizeCuit(cuitMatch[1])
  }

  const artMatch = corpus.match(/\bART\b[:\s#-]*([A-Za-zÁÉÍÓÚÑáéíóúñ0-9 .&-]{3,80})/)
  if (artMatch) {
    fields.art_name_hint = artMatch[1].replace(/\s+/g, " ").trim()
  }

  return fields
}

export function missingTripIssues(fields: ParsedTripFields, artId: string | null) {
  const issues: string[] = []
  if (!artId) issues.push("No se pudo identificar la ART con certeza.")
  if (!fields.patient_name) issues.push("Falta el nombre del paciente.")
  if (!fields.origin_address) issues.push("Falta el origen.")
  if (!fields.destination_address) issues.push("Falta el destino.")
  if (!fields.scheduled_at) issues.push("Falta la fecha del traslado.")
  return issues
}

function splitLabeledLine(line: string) {
  const match = /^([^:]{2,60})\s*[:\-–]\s*(.+)$/.exec(line)
  if (!match) return null
  return {
    label: normalizeHeader(match[1]),
    value: match[2].trim(),
  }
}

function matchAlias(label: string) {
  for (const [field, aliases] of Object.entries(LABEL_ALIASES) as [
    keyof typeof LABEL_ALIASES,
    string[],
  ][]) {
    if (aliases.includes(label)) return field
  }
  return null
}

function cleanValue(
  field: keyof typeof LABEL_ALIASES,
  value: string,
) {
  const trimmed = value.replace(/\s+/g, " ").trim()
  if (!trimmed) return null

  if (field === "patient_dni") {
    const dni = normalizeDni(trimmed)
    return dni.length >= 6 ? dni : null
  }

  if (field === "patient_phone") {
    return isValidPatientPhone(trimmed) ? trimmed : null
  }

  if (field === "scheduled_at") {
    return extractDate(trimmed)
  }

  return trimmed.slice(0, field.includes("address") ? 300 : 200)
}

function extractDate(value: string) {
  const direct = parseArgentinaDateTimeText(value)
  if (direct) return direct

  const embedded =
    value.match(
      /(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?)/,
    )?.[1] ||
    value.match(/(\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?)/)?.[1] ||
    value.match(
      /(\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4}(?:\s+(?:a\s+las\s+)?\d{1,2}:\d{2})?)/i,
    )?.[1]

  return embedded ? parseArgentinaDateTimeText(embedded) : null
}
