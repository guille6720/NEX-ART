import "server-only"
import { createHash } from "node:crypto"
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib"
import {
  DEFAULT_COORDINATES_CONFIG,
  withSectionOffset,
  type CoordinatesConfig,
  type PdfImageField,
  type PdfTextField,
} from "@/lib/pdf/coordinates"
import { APP_TIME_ZONE } from "@/lib/constants"
import { argentinaIsoHasClock } from "@/lib/datetime"
import {
  buildTripLegs,
  sectionOffsetsForModality,
  type TripModality,
} from "@/lib/trips/modality"
import type { SignerRelation } from "@/types/database"

// Identifica el voucher A4 con las dos barras impresas en cada ejemplar.
const VOUCHER_WITH_PRINTED_DATE_SLASHES_SHA256 =
  "69433c71072eb93f11b3a724018facb2d94f992f3c5b0581e29b2263f4ebada8"
const PRINTED_DATE_CELL_CENTERS = [456, 501, 544]
const PRINTED_DATE_FONT_SIZE = 9

export type StampTripInput = {
  templateBytes: Uint8Array
  coordinates: CoordinatesConfig
  patientName: string
  patientDni: string | null
  claimNumber: string
  orderNumber?: string | null
  /** Nº de Orden del ejemplar de retorno (si la ART usa uno distinto). */
  returnOrderNumber?: string | null
  includeItem?: boolean
  tripModality?: TripModality
  originAddress: string
  destinationAddress: string
  intermediateAddress?: string | null
  scheduledAt: string
  returnAt?: string | null
  signerName: string
  signerRelation: SignerRelation
  signerDni?: string | null
  signedAt: Date
  gpsCoords: string | null
  signaturePng: Uint8Array
  /** Firma del retorno; si falta se reutiliza signaturePng. */
  returnSignaturePng?: Uint8Array | null
}

/**
 * Estampa datos y firma sobre la plantilla de la ART.
 * Origen de coordenadas: abajo a la izquierda, en puntos PDF.
 * La modalidad define cuántos ejemplares del triplicado se completan (1, 2 o 3).
 */
export async function stampTripVoucher(input: StampTripInput) {
  const pdf = await PDFDocument.load(input.templateBytes, { ignoreEncryption: true })
  const page = pdf.getPages()[0]
  if (!page) {
    throw new Error("La plantilla PDF no tiene páginas.")
  }

  const modality = input.tripModality ?? "solo_ida"
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const base = {
    ...DEFAULT_COORDINATES_CONFIG,
    ...input.coordinates,
  }
  const offsets = sectionOffsetsForModality(
    modality,
    input.coordinates.section_offsets ?? DEFAULT_COORDINATES_CONFIG.section_offsets,
  )
  const legs = buildTripLegs({
    modality,
    includeItem: Boolean(input.includeItem),
    originAddress: input.originAddress,
    destinationAddress: input.destinationAddress,
    intermediateAddress: input.intermediateAddress,
    scheduledAt: input.scheduledAt,
    returnAt: input.returnAt,
  })
  const isReturnOnly = modality === "solo_retorno"
  const outboundTime =
    isReturnOnly || !argentinaIsoHasClock(input.scheduledAt)
      ? ""
      : splitArgentinaDateTime(input.scheduledAt).time
  const returnAt = isReturnOnly ? input.scheduledAt : input.returnAt
  const returnTime =
    returnAt && argentinaIsoHasClock(returnAt) ? splitArgentinaDateTime(returnAt).time : ""
  const outboundSignature = await pdf.embedPng(input.signaturePng)
  const returnSignature = input.returnSignaturePng?.byteLength
    ? await pdf.embedPng(input.returnSignaturePng)
    : outboundSignature
  const hasPrintedDateSlashes =
    createHash("sha256").update(input.templateBytes).digest("hex") ===
    VOUCHER_WITH_PRINTED_DATE_SLASHES_SHA256

  offsets.forEach((offsetY, index) => {
    const leg = legs[index] ?? legs[legs.length - 1]
    if (!leg) return
    const coords = withSectionOffset(base, offsetY)
    const isReturnLeg = leg.label === "Retorno" || (modality === "ida_retorno" && index === 1)
    const orderForLeg = isReturnLeg
      ? (input.returnOrderNumber?.trim() || input.orderNumber)
      : input.orderNumber
    stampSection(page, font, coords, { ...input, orderNumber: orderForLeg }, leg, {
      outboundTime,
      returnTime,
      isReturnOnly,
      signatureImage: isReturnLeg ? returnSignature : outboundSignature,
      hasPrintedDateSlashes,
    })
  })

  return pdf.save({ useObjectStreams: false })
}

function stampSection(
  page: PDFPage,
  font: PDFFont,
  coords: CoordinatesConfig,
  input: StampTripInput,
  leg: { item: string | null; label: string; origin: string; destination: string; at: string },
  extras: {
    outboundTime: string
    returnTime: string
    isReturnOnly: boolean
    signatureImage: Awaited<ReturnType<PDFDocument["embedPng"]>>
    hasPrintedDateSlashes: boolean
  },
) {
  const scheduled = splitArgentinaDateTime(leg.at)
  const signed = splitArgentinaDateTime(input.signedAt.toISOString())

  // Fila del voucher: Nº de Orden | Item (opcionales) | Hora ida | Hora retorno
  if (coords.order_number && input.orderNumber) {
    drawField(page, font, coords.order_number, sanitizePdfText(input.orderNumber))
  }
  if (coords.item && leg.item) {
    drawField(page, font, coords.item, sanitizePdfText(leg.item))
  }
  if (coords.time && !extras.isReturnOnly && extras.outboundTime) {
    drawField(page, font, coords.time, sanitizePdfText(extras.outboundTime))
  }
  if (coords.return_time && extras.returnTime) {
    drawField(page, font, coords.return_time, sanitizePdfText(extras.returnTime))
  }

  // Nº de Siniestro (opcional) | Fecha traslado
  if (input.claimNumber) {
    drawField(page, font, coords.claim_number, sanitizePdfText(input.claimNumber))
  }
  if (extras.hasPrintedDateSlashes && scheduled.dateParts) {
    scheduled.dateParts.forEach((part, index) => {
      const width = font.widthOfTextAtSize(part, PRINTED_DATE_FONT_SIZE)
      drawField(page, font, {
        x: PRINTED_DATE_CELL_CENTERS[index] - width / 2,
        y: coords.date.y,
        size: PRINTED_DATE_FONT_SIZE,
      }, part)
    })
  } else {
    const hasTimeField = extras.isReturnOnly ? coords.return_time : coords.time
    const clock = argentinaIsoHasClock(leg.at) ? scheduled.time : ""
    const dateText = hasTimeField || !clock
      ? scheduled.date
      : `${scheduled.date} ${clock}`.trim()
    drawField(page, font, coords.date, sanitizePdfText(dateText))
  }

  // Apellido y Nombre | DNI · Origen · Destino (del ítem/tramo)
  drawField(page, font, coords.patient_name, sanitizePdfText(input.patientName))
  drawField(page, font, coords.dni, sanitizePdfText(input.patientDni ?? ""))
  drawField(page, font, coords.origin, sanitizePdfText(leg.origin))
  drawField(page, font, coords.destination, sanitizePdfText(leg.destination))

  const clarification =
    input.signerRelation === "titular"
      ? sanitizePdfText(input.signerName)
      : sanitizePdfText(`${input.signerName} (familiar)`)
  drawField(page, font, coords.clarification, clarification)

  if (coords.signer_dni && input.signerRelation === "familiar_acompanante" && input.signerDni) {
    drawField(page, font, coords.signer_dni, sanitizePdfText(`DNI ${input.signerDni}`))
  }

  drawField(
    page,
    font,
    coords.timestamp,
    sanitizePdfText(`Firmado ${signed.date} ${signed.time}`),
  )

  if (input.gpsCoords && coords.gps) {
    drawField(page, font, coords.gps, sanitizePdfText(`GPS ${input.gpsCoords}`))
  }

  drawEmbeddedSignature(page, coords.signature_img, extras.signatureImage)
}

function drawField(page: PDFPage, font: PDFFont, field: PdfTextField, text: string) {
  if (!text) return

  const maxWidth = field.maxWidth ?? 450
  const maxLines = field.maxLines ?? (field.maxWidth && field.maxWidth > 280 ? 2 : 1)
  const fitted = fitText(text, font, field.size ?? 9, maxWidth, maxLines)
  const lineHeight = fitted.size + 1.5

  fitted.lines.forEach((line, index) => {
    page.drawText(line, {
      x: field.x,
      y: field.y - index * lineHeight,
      size: fitted.size,
      font,
      color: rgb(0.08, 0.08, 0.08),
    })
  })
}

function drawEmbeddedSignature(
  page: PDFPage,
  field: PdfImageField,
  image: Awaited<ReturnType<PDFDocument["embedPng"]>>,
) {
  const scaled = image.scaleToFit(field.width, field.height)
  // Centrado horizontal dentro del recuadro de firma, apoyado sobre la línea.
  const x = field.x + Math.max(0, (field.width - scaled.width) / 2)
  page.drawImage(image, {
    x,
    y: field.y,
    width: scaled.width,
    height: scaled.height,
  })
}

function fitText(
  text: string,
  font: PDFFont,
  preferredSize: number,
  maxWidth: number,
  maxLines: number,
) {
  let size = preferredSize
  while (size >= 6) {
    const wrapped = wrapText(text, font, size, maxWidth)
    if (wrapped.length <= maxLines) {
      return { size, lines: wrapped }
    }
    size -= 0.5
  }

  return {
    size: 6,
    lines: finalizeLines(text, font, 6, maxWidth, maxLines),
  }
}

function finalizeLines(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  maxLines: number,
) {
  const lines = wrapText(text, font, size, maxWidth)
  if (lines.length <= maxLines) return lines

  const kept = lines.slice(0, maxLines)
  const last = kept[maxLines - 1] ?? ""
  kept[maxLines - 1] = ellipsize(last, font, size, maxWidth)
  return kept
}

function ellipsize(text: string, font: PDFFont, size: number, maxWidth: number) {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text
  let candidate = text
  while (candidate.length > 1 && font.widthOfTextAtSize(`${candidate}...`, size) > maxWidth) {
    candidate = candidate.slice(0, -1).trimEnd()
  }
  return `${candidate}...`
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number) {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return []

  const lines: string[] = []
  let current = words[0]

  for (let index = 1; index < words.length; index += 1) {
    const next = `${current} ${words[index]}`
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      current = next
      continue
    }

    if (font.widthOfTextAtSize(current, size) > maxWidth) {
      lines.push(...hardBreak(current, font, size, maxWidth))
      current = words[index]
    } else {
      lines.push(current)
      current = words[index]
    }
  }

  if (font.widthOfTextAtSize(current, size) > maxWidth) {
    lines.push(...hardBreak(current, font, size, maxWidth))
  } else {
    lines.push(current)
  }

  return lines
}

function hardBreak(text: string, font: PDFFont, size: number, maxWidth: number) {
  const parts: string[] = []
  let current = ""
  for (const char of text) {
    const next = `${current}${char}`
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      current = next
    } else {
      if (current) parts.push(current)
      current = char
    }
  }
  if (current) parts.push(current)
  return parts
}

function splitArgentinaDateTime(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return { date: iso, time: "" }
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""

  const dateParts = [read("day"), read("month"), read("year")]
  return {
    date: dateParts.join("/"),
    dateParts,
    time: `${read("hour")}:${read("minute")}`,
  }
}

/** Helvetica (WinAnsi) cubre español básico; el resto se reemplaza. */
export function sanitizePdfText(value: string) {
  return value
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?")
    .replace(/\s+/g, " ")
    .trim()
}

export function decodePngDataUrl(dataUrl: string) {
  const marker = "data:image/png;base64,"
  if (!dataUrl.startsWith(marker)) {
    throw new Error("La firma no es un PNG válido.")
  }
  const base64 = dataUrl.slice(marker.length)
  return Uint8Array.from(Buffer.from(base64, "base64"))
}
