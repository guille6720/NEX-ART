import "server-only"
import JSZip from "jszip"
import type { SupabaseClient } from "@supabase/supabase-js"
import {
  BILLING_EXPORT_LIMIT,
  csvEscape,
  voucherZipEntryName,
  type BillingFilters,
} from "@/lib/admin/billing"
import {
  listAllSignedTripsForExport,
  type BillingTrip,
} from "@/lib/admin/billing-data"
import { formatArgentina } from "@/lib/datetime"
import { STORAGE_BUCKETS } from "@/lib/storage"
import type { Database, SignerRelation } from "@/types/database"

type AdminDb = SupabaseClient<Database>

const RELATION_LABEL: Record<SignerRelation, string> = {
  titular: "titular",
  familiar_acompanante: "familiar_acompanante",
}

export type BillingZipResult =
  | {
      ok: true
      bytes: Uint8Array
      included: number
      missing: string[]
      truncated: boolean
    }
  | { ok: false; error: string; status: number }

export async function buildBillingZip(
  supabase: AdminDb,
  filters: BillingFilters,
): Promise<BillingZipResult> {
  if (!filters.from || !filters.to) {
    return {
      ok: false,
      status: 400,
      error: "Elegí un rango de fechas (desde y hasta) para exportar.",
    }
  }

  const { trips, truncated, error } = await listAllSignedTripsForExport(supabase, filters)
  if (error) {
    return { ok: false, status: 500, error }
  }
  if (trips.length === 0) {
    return {
      ok: false,
      status: 404,
      error: "No hay comprobantes firmados para esos filtros.",
    }
  }

  const zip = new JSZip()
  const missing: string[] = []
  const usedNames = new Set<string>()
  let included = 0

  for (let index = 0; index < trips.length; index += 20) {
    const chunk = trips.slice(index, index + 20)
    const downloads = await Promise.all(
      chunk.map(async (trip) => {
        if (!trip.signed_pdf_url) {
          return {
            trip,
            bytes: null as Uint8Array | null,
            reason: "El viaje no tiene ruta de PDF en la base.",
          }
        }
        try {
          const { data, error: downloadError } = await supabase.storage
            .from(STORAGE_BUCKETS.vouchers)
            .download(trip.signed_pdf_url)
          if (downloadError || !data) {
            return {
              trip,
              bytes: null,
              reason: downloadError?.message ?? "No se pudo descargar el objeto de Storage.",
            }
          }
          return {
            trip,
            bytes: new Uint8Array(await data.arrayBuffer()),
            reason: null as string | null,
          }
        } catch (error) {
          return {
            trip,
            bytes: null,
            reason:
              error instanceof Error
                ? error.message
                : "Error inesperado al leer el PDF de Storage.",
          }
        }
      }),
    )

    for (const item of downloads) {
      if (!item.bytes) {
        missing.push(
          `${item.trip.claim_number} · ${item.trip.patient_name} (${item.trip.id.slice(0, 8)}) · ${item.trip.signed_pdf_url ?? "sin ruta"} · ${item.reason ?? "desconocido"}`,
        )
        continue
      }

      const entryName = uniqueName(
        voucherZipEntryName({
          artName: item.trip.art_name,
          signedAt: item.trip.signed_at ?? item.trip.scheduled_at,
          patientName: item.trip.patient_name,
          claimNumber: item.trip.claim_number ?? "sin-siniestro",
          tripId: item.trip.id,
        }),
        usedNames,
      )
      zip.file(entryName, item.bytes)
      included += 1
    }
  }

  if (included === 0) {
    return {
      ok: false,
      status: 404,
      error:
        "Los viajes aparecen como firmados, pero no se encontraron los PDF en Storage. Revisá el bucket signed-vouchers.",
    }
  }

  zip.file(
    "resumen.csv",
    buildSummaryCsv(trips.filter((trip) => trip.signed_pdf_url), missing, truncated),
  )

  if (missing.length > 0) {
    zip.file(
      "faltantes.txt",
      [
        "Estos comprobantes figuran como firmados, pero no se pudo incluir su PDF.",
        "La exportación continúa con el resto de archivos válidos.",
        "",
        `Incluidos: ${included}`,
        `Faltantes: ${missing.length}`,
        "",
        ...missing.map((item) => `- ${item}`),
        "",
      ].join("\n"),
    )
  }

  if (truncated) {
    zip.file(
      "aviso_limite.txt",
      [
        `Se alcanzó el tope de exportación (${BILLING_EXPORT_LIMIT} comprobantes).`,
        "El ZIP incluye solo los primeros registros del período filtrado, ordenados por fecha de firma.",
        "Para completar la facturación, acotá el rango de fechas o filtrá por una ART.",
        "",
      ].join("\n"),
    )
  }

  const bytes = await zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  })

  return { ok: true, bytes, included, missing, truncated }
}

function uniqueName(name: string, used: Set<string>) {
  if (!used.has(name)) {
    used.add(name)
    return name
  }

  const extensionIndex = name.lastIndexOf(".")
  const base = extensionIndex >= 0 ? name.slice(0, extensionIndex) : name
  const extension = extensionIndex >= 0 ? name.slice(extensionIndex) : ""
  let index = 2
  let candidate = `${base}_${index}${extension}`
  while (used.has(candidate)) {
    index += 1
    candidate = `${base}_${index}${extension}`
  }
  used.add(candidate)
  return candidate
}

function buildSummaryCsv(
  trips: BillingTrip[],
  missing: string[],
  truncated: boolean,
) {
  const header = [
    "fecha_programada",
    "fecha_firma",
    "art",
    "siniestro",
    "paciente",
    "dni",
    "origen",
    "destino",
    "firmado_por",
    "vinculo",
    "dni_firmante",
    "gps",
    "ruta_pdf",
    "trip_id",
  ]

  const lines = [
    header.join(","),
    ...trips.map((trip) =>
      [
        formatArgentina(trip.scheduled_at),
        trip.signed_at ? formatArgentina(trip.signed_at) : "",
        trip.art_name,
        trip.claim_number,
        trip.patient_name,
        trip.patient_dni,
        trip.origin_address,
        trip.destination_address,
        trip.signer_name ?? "",
        trip.signer_relation ? RELATION_LABEL[trip.signer_relation] : "",
        trip.signer_dni ?? "",
        trip.gps_coords ?? "",
        trip.signed_pdf_url ?? "",
        trip.id,
      ]
        .map((value) => csvEscape(value))
        .join(","),
    ),
  ]

  if (missing.length > 0) {
    lines.push("")
    lines.push(csvEscape(`PDF faltantes: ${missing.length}`))
  }
  if (truncated) {
    lines.push(csvEscape(`Exportación limitada a ${BILLING_EXPORT_LIMIT} filas`))
  }

  return `\uFEFF${lines.join("\n")}\n`
}
