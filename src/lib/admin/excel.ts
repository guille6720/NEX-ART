import { buildArgentinaIso, parseArgentinaDateTimeText } from "@/lib/datetime"
import { MAX_SPREADSHEET_BYTES, isSpreadsheetUpload } from "@/lib/uploads"
import { normalizeDni, normalizeHeader } from "@/lib/admin/normalize"

export const IMPORT_FIELDS = [
  { key: "patient_name", label: "Paciente", required: true },
  { key: "patient_dni", label: "DNI", required: true },
  { key: "claim_number", label: "Siniestro", required: true },
  { key: "origin_address", label: "Origen", required: true },
  { key: "destination_address", label: "Destino", required: true },
  { key: "scheduled_at", label: "Fecha y hora", required: true },
] as const

export type ImportField = (typeof IMPORT_FIELDS)[number]["key"]

const HEADER_ALIASES: Record<string, ImportField> = {
  paciente: "patient_name",
  nombre: "patient_name",
  "nombre paciente": "patient_name",
  "nombre del paciente": "patient_name",
  patient: "patient_name",
  dni: "patient_dni",
  documento: "patient_dni",
  "dni paciente": "patient_dni",
  siniestro: "claim_number",
  "nro siniestro": "claim_number",
  "n siniestro": "claim_number",
  "numero de siniestro": "claim_number",
  "numero siniestro": "claim_number",
  claim: "claim_number",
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
}

export type ParsedSheetRow = {
  row: number
  patient_name: string
  patient_dni: string
  claim_number: string
  origin_address: string
  destination_address: string
  scheduled_at: string | null
  error: string | null
}

const MAX_ROWS = 2000

export async function readSpreadsheet(file: File): Promise<SheetPreview> {
  if (!isSpreadsheetUpload(file)) {
    throw new Error("El archivo tiene que ser .xlsx, .xls o .csv.")
  }
  if (file.size > MAX_SPREADSHEET_BYTES) {
    throw new Error("La planilla no puede superar 8 MB.")
  }

  const XLSX = await import("xlsx")
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false })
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

  const mapping = suggestMapping(headers)
  return {
    headers: headers.filter((header) => header.length > 0),
    mapping,
    sources,
    rows: sources.map((source) => applyMapping(source, mapping)),
    truncated,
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
  const claim = read("claim_number")
  const origin = read("origin_address")
  const destination = read("destination_address")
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
  } else if (!patientName || !dni || !claim || !origin || !destination) {
    error = "Hay campos vacíos."
  } else if (dni.length < 6 || dni.length > 10) {
    error = "El DNI tiene que tener entre 6 y 10 dígitos."
  } else if (!scheduled) {
    error = rawDate ? `No pude leer la fecha "${rawDate}".` : "Falta la fecha."
  }

  return {
    row: entry.row,
    patient_name: patientName,
    patient_dni: dni,
    claim_number: claim,
    origin_address: origin,
    destination_address: destination,
    scheduled_at: scheduled,
    error,
  }
}

function suggestMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {}
  for (const header of headers) {
    const field = HEADER_ALIASES[normalizeHeader(header)]
    if (field && !mapping[field]) mapping[field] = header
  }
  return mapping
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
