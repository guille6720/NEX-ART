import { buildArgentinaIso, parseArgentinaDateTimeText } from "@/lib/datetime"
import { MAX_SPREADSHEET_BYTES, isSpreadsheetUpload } from "@/lib/uploads"
import { normalizeDni, normalizeHeader } from "@/lib/admin/normalize"
import { PATIENT_PHONE_ERROR, isValidPatientPhone } from "@/lib/patient-phone"
import type { TripModality } from "@/types/database"

export const IMPORT_FIELDS = [
  { key: "patient_name", label: "Paciente", required: true },
  { key: "patient_dni", label: "DNI", required: false },
  { key: "patient_phone", label: "Teléfono del paciente", required: false },
  { key: "claim_number", label: "Siniestro", required: false },
  { key: "order_number", label: "Nº traslado / orden", required: false },
  { key: "origin_address", label: "Origen", required: true },
  { key: "destination_address", label: "Destino", required: true },
  { key: "scheduled_at", label: "Fecha", required: true },
  { key: "trip_modality", label: "Tipo de viaje", required: false },
] as const

export type ImportField = (typeof IMPORT_FIELDS)[number]["key"]

const HEADER_ALIASES: Record<string, ImportField> = {
  paciente: "patient_name",
  nombre: "patient_name",
  "nombre paciente": "patient_name",
  "nombre del paciente": "patient_name",
  accidentado: "patient_name",
  patient: "patient_name",
  dni: "patient_dni",
  documento: "patient_dni",
  "dni paciente": "patient_dni",
  telefono: "patient_phone",
  tel: "patient_phone",
  celular: "patient_phone",
  "telefono paciente": "patient_phone",
  "telefono del paciente": "patient_phone",
  "celular paciente": "patient_phone",
  "celular del paciente": "patient_phone",
  siniestro: "claim_number",
  "nro siniestro": "claim_number",
  "n siniestro": "claim_number",
  "numero de siniestro": "claim_number",
  "numero siniestro": "claim_number",
  claim: "claim_number",
  "nro traslado": "order_number",
  "nro. traslado": "order_number",
  "numero de traslado": "order_number",
  "número de traslado": "order_number",
  "nº de orden": "order_number",
  "nro de orden": "order_number",
  orden: "order_number",
  origen: "origin_address",
  desde: "origin_address",
  "domicilio origen": "origin_address",
  destino: "destination_address",
  hasta: "destination_address",
  "domicilio destino": "destination_address",
  fecha: "scheduled_at",
  horario: "scheduled_at",
  "fecha hora": "scheduled_at",
  "fecha y hora": "scheduled_at",
  "fecha traslado": "scheduled_at",
  "fecha del traslado": "scheduled_at",
  "tipo de viaje": "trip_modality",
  modalidad: "trip_modality",
  tramo: "trip_modality",
}

export type ColumnMapping = Partial<Record<ImportField, string>>

export type SheetRowSource = {
  row: number
  cells: Record<string, string>
  dates: Record<string, string>
}

export type SheetPreview = {
  headers: string[]
  mapping: ColumnMapping
  sources: SheetRowSource[]
  rows: ParsedSheetRow[]
  truncated: boolean
  formatLabel?: string
}

export type ParsedSheetRow = {
  row: number
  patient_name: string
  patient_dni: string
  patient_phone: string
  claim_number: string
  order_number: string
  origin_address: string
  destination_address: string
  scheduled_at: string | null
  trip_modality: TripModality
  error: string | null
}

const MAX_ROWS = 2000
const ORIGIN_COMPOSED = "Origen (RadGrid)"
const DESTINATION_COMPOSED = "Destino (RadGrid)"

export async function readSpreadsheet(input: File | File[]): Promise<SheetPreview> {
  const files = (Array.isArray(input) ? input : [input]).filter(Boolean)
  if (files.length === 0) {
    throw new Error("Elegí un archivo de planilla.")
  }

  for (const file of files) {
    if (file.size > MAX_SPREADSHEET_BYTES) {
      throw new Error(`"${file.name}" supera los 8 MB.`)
    }
  }

  const htmlCandidate = await resolveHtmlExport(files)
  if (htmlCandidate) {
    return previewFromMatrix(htmlCandidate.matrix, htmlCandidate.label)
  }

  const binary = files.find((file) => isSpreadsheetUpload(file))
  if (!binary) {
    throw new Error(
      "El archivo tiene que ser .xlsx, .xls, .csv o el sheet001.htm del export RadGrid.",
    )
  }

  const bytes = new Uint8Array(await binary.arrayBuffer())
  if (looksLikeHtmlBytes(bytes)) {
    const text = decodeText(bytes)
    if (isHtmlFramesetWorkbook(text)) {
      throw radGridFramesetError()
    }
    const matrix = parseHtmlTableMatrix(text)
    if (!matrix) {
      throw new Error("No encontré una tabla con datos en el archivo HTML.")
    }
    return previewFromMatrix(matrix, "Export HTML / RadGrid")
  }

  const XLSX = await import("xlsx")
  const workbook = XLSX.read(bytes, { type: "array", cellDates: false })
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) {
    throw new Error("La planilla no tiene hojas.")
  }

  const sheet = workbook.Sheets[sheetName]
  const ref = sheet["!ref"]
  if (!ref) {
    throw new Error("La hoja está vacía.")
  }

  const range = XLSX.utils.decode_range(ref)
  const headers: string[] = []
  for (let column = range.s.c; column <= range.e.c; column += 1) {
    const cell = sheet[XLSX.utils.encode_cell({ r: range.s.r, c: column })]
    headers.push(cellText(cell))
  }

  if (headers.every((header) => header.length === 0)) {
    throw new Error("La primera fila no tiene nombres de columna.")
  }

  const totalRows = range.e.r - range.s.r
  const truncated = totalRows > MAX_ROWS
  const lastRow = Math.min(range.e.r, range.s.r + MAX_ROWS)
  const sources: SheetRowSource[] = []

  for (let rowIndex = range.s.r + 1; rowIndex <= lastRow; rowIndex += 1) {
    const cells: Record<string, string> = {}
    const dates: Record<string, string> = {}
    let hasValue = false

    headers.forEach((header, columnOffset) => {
      if (!header) return
      const cell = sheet[XLSX.utils.encode_cell({ r: rowIndex, c: range.s.c + columnOffset })]
      const text = cellText(cell)
      if (text) hasValue = true
      cells[header] = text
      const parsedDate = dateFromCell(XLSX, cell)
      if (parsedDate) dates[header] = parsedDate
    })

    if (!hasValue) continue
    sources.push({ row: rowIndex + 1, cells, dates })
  }

  if (sources.length === 0) {
    throw new Error("No hay filas con datos debajo del encabezado.")
  }

  // Si la planilla binaria trae columnas RadGrid, componemos origen/destino.
  const matrix = [
    headers,
    ...sources.map((source) => headers.map((header) => source.cells[header] ?? "")),
  ]
  if (isRadGridMatrix(headers)) {
    return {
      ...previewFromMatrix(matrix, binary.name),
      truncated,
    }
  }

  const mapping = suggestMapping(headers.filter(Boolean))
  return {
    headers: headers.filter((header) => header.length > 0),
    mapping,
    sources,
    rows: sources.map((source) => applyMapping(source, mapping)),
    truncated,
    formatLabel: binary.name,
  }
}

export function rowsFromMapping(sources: SheetRowSource[], mapping: ColumnMapping) {
  return sources.map((source) => applyMapping(source, mapping))
}

export function applyMapping(entry: SheetRowSource, mapping: ColumnMapping): ParsedSheetRow {
  const read = (field: ImportField) => {
    const header = mapping[field]
    return header ? (entry.cells[header] ?? "").trim() : ""
  }

  const patientName = read("patient_name")
  const dni = normalizeDni(read("patient_dni"))
  const phoneText = read("patient_phone")
  // "-" o "no tiene" equivalen a vacío.
  const phone = /\d/.test(phoneText) ? phoneText : ""
  const claim = read("claim_number")
  const order = read("order_number")
  const origin = read("origin_address")
  const destination = read("destination_address")
  const modalityRaw = read("trip_modality")
  const tripModality = parseTripModality(modalityRaw)
  const dateHeader = mapping.scheduled_at
  const rawDate = dateHeader ? (entry.cells[dateHeader] ?? "").trim() : ""
  const scheduled =
    (dateHeader ? entry.dates[dateHeader] : null) || parseArgentinaDateTimeText(rawDate)

  const missing = IMPORT_FIELDS.filter((field) => field.required && !mapping[field.key]).map(
    (field) => field.label,
  )
  let error: string | null = null
  if (missing.length > 0) {
    error = `Falta mapear: ${missing.join(", ")}.`
  } else if (!patientName || !origin || !destination) {
    error = "Hay campos vacíos."
  } else if (dni && (dni.length < 6 || dni.length > 10)) {
    error = "El DNI tiene que tener entre 6 y 10 dígitos."
  } else if (phone && !isValidPatientPhone(phone)) {
    error = PATIENT_PHONE_ERROR
  } else if (!scheduled) {
    error = rawDate ? `No pude leer la fecha "${rawDate}".` : "Falta la fecha."
  }

  return {
    row: entry.row,
    patient_name: patientName,
    patient_dni: dni,
    patient_phone: phone,
    claim_number: claim,
    order_number: order,
    origin_address: origin,
    destination_address: destination,
    scheduled_at: scheduled,
    trip_modality: tripModality,
    error,
  }
}

async function resolveHtmlExport(files: File[]) {
  const decoded: { file: File; text: string }[] = []
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!looksLikeHtmlBytes(bytes) && !/\.html?$/i.test(file.name)) continue
    decoded.push({ file, text: decodeText(bytes) })
  }
  if (decoded.length === 0) return null

  for (const item of decoded) {
    const matrix = parseHtmlTableMatrix(item.text)
    if (matrix) {
      return {
        matrix,
        label: isRadGridMatrix(matrix[0] ?? [])
          ? "RadGrid (HTML Excel)"
          : `HTML · ${item.file.name}`,
      }
    }
  }

  if (decoded.some((item) => isHtmlFramesetWorkbook(item.text))) {
    throw radGridFramesetError()
  }

  return null
}

function previewFromMatrix(matrix: string[][], formatLabel?: string): SheetPreview {
  const enriched = enrichRadGridMatrix(matrix)
  const headers = enriched[0] ?? []
  if (!headers.some((header) => header.trim())) {
    throw new Error("La primera fila no tiene nombres de columna.")
  }

  const truncated = enriched.length - 1 > MAX_ROWS
  const body = enriched.slice(1, MAX_ROWS + 1)
  const sources: SheetRowSource[] = []

  body.forEach((values, index) => {
    const cells: Record<string, string> = {}
    let hasValue = false
    headers.forEach((header, column) => {
      if (!header) return
      const text = (values[column] ?? "").trim()
      if (text) hasValue = true
      cells[header] = text
    })
    if (!hasValue) return
    sources.push({ row: index + 2, cells, dates: {} })
  })

  if (sources.length === 0) {
    throw new Error("No hay filas con datos debajo del encabezado.")
  }

  const mapping = suggestMapping(headers.filter(Boolean))
  return {
    headers: headers.filter((header) => header.length > 0),
    mapping,
    sources,
    rows: sources.map((source) => applyMapping(source, mapping)),
    truncated,
    formatLabel,
  }
}

function enrichRadGridMatrix(matrix: string[][]) {
  const headers = [...(matrix[0] ?? [])]
  if (!isRadGridMatrix(headers)) return matrix

  const indexOf = (...aliases: string[]) =>
    headers.findIndex((header) => aliases.includes(normalizeHeader(header)))

  const salidaCalle = indexOf("salidacalle", "salida calle")
  const salidaNro = indexOf("salidanro", "salida nro", "salida numero", "salida número")
  const salidaLocalidad = indexOf("localidad salida")
  const destinoCalle = indexOf("destinocalle", "destino calle")
  const destinoNro = indexOf("destinonro", "destino nro", "destino numero", "destino número")
  const destinoLocalidad = indexOf("localidad destino")

  const nextHeaders = [...headers]
  if (!nextHeaders.includes(ORIGIN_COMPOSED)) nextHeaders.push(ORIGIN_COMPOSED)
  if (!nextHeaders.includes(DESTINATION_COMPOSED)) nextHeaders.push(DESTINATION_COMPOSED)

  const rows = matrix.slice(1).map((row) => {
    const origin = composeAddress(
      row[salidaCalle] ?? "",
      row[salidaNro] ?? "",
      row[salidaLocalidad] ?? "",
    )
    const destination = composeAddress(
      row[destinoCalle] ?? "",
      row[destinoNro] ?? "",
      row[destinoLocalidad] ?? "",
    )
    const next = [...row]
    while (next.length < nextHeaders.length) next.push("")
    next[nextHeaders.indexOf(ORIGIN_COMPOSED)] = origin
    next[nextHeaders.indexOf(DESTINATION_COMPOSED)] = destination
    return next
  })

  return [nextHeaders, ...rows]
}

function isRadGridMatrix(headers: string[]) {
  const normalized = headers.map(normalizeHeader)
  return (
    normalized.includes("accidentado") &&
    (normalized.includes("salidacalle") ||
      normalized.includes("salida calle") ||
      normalized.includes("nro traslado"))
  )
}

function composeAddress(street: string, number: string, locality: string) {
  const streetPart = [street.trim(), number.trim()].filter(Boolean).join(" ").trim()
  return [streetPart, locality.trim()].filter(Boolean).join(", ")
}

function parseTripModality(value: string): TripModality {
  const key = normalizeHeader(value)
  if (!key) return "solo_ida"
  if (
    key === "vuelta" ||
    key === "retorno" ||
    key === "regreso" ||
    key === "solo retorno" ||
    key.includes("vuelta") ||
    key.includes("retorno")
  ) {
    return "solo_retorno"
  }
  return "solo_ida"
}

function suggestMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {}
  for (const header of headers) {
    if (header === ORIGIN_COMPOSED) {
      mapping.origin_address ??= header
      continue
    }
    if (header === DESTINATION_COMPOSED) {
      mapping.destination_address ??= header
      continue
    }
    const field = HEADER_ALIASES[normalizeHeader(header)]
    if (field && !mapping[field]) mapping[field] = header
  }
  return mapping
}

function parseHtmlTableMatrix(html: string): string[][] | null {
  const tables = [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)]
  let best: string[][] | null = null

  for (const table of tables) {
    const rows: string[][] = []
    for (const rowMatch of table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = [...rowMatch[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cell) =>
        decodeHtmlCell(cell[1]),
      )
      if (cells.some(Boolean)) rows.push(cells)
    }
    if (rows.length < 2) continue
    if (!best || scoreMatrix(rows) > scoreMatrix(best)) best = rows
  }

  return best
}

function scoreMatrix(matrix: string[][]) {
  const headers = matrix[0] ?? []
  let score = matrix.length
  if (isRadGridMatrix(headers)) score += 1000
  for (const header of headers) {
    if (HEADER_ALIASES[normalizeHeader(header)]) score += 20
  }
  return score
}

function decodeHtmlCell(value: string) {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)))
    .replace(/\s+/g, " ")
    .trim()
}

function looksLikeHtmlBytes(bytes: Uint8Array) {
  const head = decodeText(bytes.slice(0, 256)).trimStart().toLowerCase()
  return (
    head.startsWith("<html") ||
    head.startsWith("<!doctype html") ||
    head.startsWith("<table") ||
    head.includes("xmlns:x=\"urn:schemas-microsoft-com:office:excel\"")
  )
}

function isHtmlFramesetWorkbook(text: string) {
  return (
    /<frameset\b/i.test(text) ||
    /WorksheetSource\s+HRef=/i.test(text) ||
    /sheet00\d+\.htm/i.test(text)
  ) && !/<table\b[^>]*>[\s\S]*Accidentado/i.test(text)
}

function radGridFramesetError() {
  return new Error(
    "Este RadGridExport.xls es solo el índice HTML. Subí también sheet001.htm de la carpeta RadGridExport_archivos (podés seleccionar los dos juntos), o subí solo sheet001.htm.",
  )
}

function decodeText(bytes: Uint8Array) {
  const head = bytes.slice(0, 4)
  if (head[0] === 0xff && head[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes)
  }
  if (head[0] === 0xfe && head[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes)
  }
  if (head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf) {
    return new TextDecoder("utf-8").decode(bytes)
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes)
}

function cellText(cell: { w?: string; v?: unknown } | undefined) {
  if (!cell) return ""
  if (typeof cell.w === "string" && cell.w.trim()) return cell.w.trim()
  if (cell.v == null) return ""
  return String(cell.v).trim()
}

function dateFromCell(
  XLSX: typeof import("xlsx"),
  cell: { t?: string; z?: unknown; v?: unknown } | undefined,
) {
  if (!cell || typeof cell.v !== "number" || typeof cell.z !== "string") return null
  const format = cell.z.replace(/\[[^\]]*\]/g, "").toLowerCase()
  if (!/[dmy]/.test(format)) return null
  const parsed = XLSX.SSF.parse_date_code(cell.v)
  if (!parsed) return null
  return buildArgentinaIso(parsed.y, parsed.m, parsed.d, parsed.H, parsed.M)
}
