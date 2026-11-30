export const MAX_TEMPLATE_BYTES = 10 * 1024 * 1024
export const MAX_SPREADSHEET_BYTES = 8 * 1024 * 1024

const SPREADSHEET_EXTENSIONS = [".xlsx", ".xls", ".csv", ".htm", ".html"] as const

export function isPdfUpload(file: File) {
  const name = file.name.toLowerCase()
  const type = (file.type || "").toLowerCase()
  const extensionOk = name.endsWith(".pdf")
  const mimeOk =
    !type ||
    type === "application/pdf" ||
    type === "application/x-pdf" ||
    type === "application/octet-stream"
  return extensionOk && mimeOk
}

export function isSpreadsheetUpload(file: File) {
  const name = file.name.toLowerCase()
  const type = (file.type || "").toLowerCase()
  const extensionOk = SPREADSHEET_EXTENSIONS.some((ext) => name.endsWith(ext))
  const mimeOk =
    !type ||
    type.includes("sheet") ||
    type.includes("excel") ||
    type === "text/csv" ||
    type === "application/csv" ||
    type === "application/vnd.ms-excel" ||
    type === "application/octet-stream" ||
    type === "text/plain" ||
    type === "text/html" ||
    type === "application/xhtml+xml"
  return extensionOk && mimeOk
}

export function assertPdfMagic(bytes: Uint8Array) {
  const header = new TextDecoder().decode(bytes.slice(0, 5))
  return header === "%PDF-"
}

export function assertPngMagic(bytes: Uint8Array) {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  )
}
