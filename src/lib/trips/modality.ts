import { TRIP_MODALITIES, TRIP_MODALITY_VOUCHER_COUNT } from "@/lib/constants"

export type TripModality = (typeof TRIP_MODALITIES)[number]

export type TripLeg = {
  /** Valor de "Item:" en el voucher (1, 2, 3). Null si la ART no usa Item. */
  item: string | null
  label: string
  origin: string
  destination: string
  /** ISO de la hora de ese tramo → "Hora ida" del ejemplar. */
  at: string
}

/**
 * Cada ejemplar del triplicado del voucher = un Ítem.
 * - solo_ida → 1 ejemplar (Item 1)
 * - ida_retorno → 2 ejemplares (Item 1 ida, Item 2 retorno invertido)
 * - viaje_intermedio → 3 ejemplares (ida → intermedio → destino → origen)
 *
 * Campos del voucher por ejemplar: Nº de Orden, Item, Hora ida, Hora retorno,
 * Siniestro, Fecha, Nombre, DNI, Origen, Destino, Firma.
 */
export function buildTripLegs(input: {
  modality: TripModality
  includeItem?: boolean
  originAddress: string
  destinationAddress: string
  intermediateAddress?: string | null
  scheduledAt: string
  returnAt?: string | null
}): TripLeg[] {
  const origin = input.originAddress.trim()
  const destination = input.destinationAddress.trim()
  const intermediate = (input.intermediateAddress ?? "").trim()
  const returnAt = input.returnAt ?? input.scheduledAt
  const item = (n: string) => (input.includeItem ? n : null)

  switch (input.modality) {
    case "solo_ida":
    case "retorno_propio":
      return [{ item: item("1"), label: "Ida", origin, destination, at: input.scheduledAt }]
    case "solo_retorno":
      return [{ item: item("2"), label: "Retorno", origin, destination, at: input.scheduledAt }]
    case "ida_retorno":
      return [
        { item: item("1"), label: "Ida", origin, destination, at: input.scheduledAt },
        {
          item: item("2"),
          label: "Retorno",
          origin: destination,
          destination: origin,
          at: returnAt,
        },
      ]
    case "viaje_intermedio":
      return [
        {
          item: item("1"),
          label: "Ida",
          origin,
          destination: intermediate || destination,
          at: input.scheduledAt,
        },
        {
          item: item("2"),
          label: "Intermedio",
          origin: intermediate || origin,
          destination,
          at: input.scheduledAt,
        },
        {
          item: item("3"),
          label: "Retorno",
          origin: destination,
          destination: origin,
          at: returnAt,
        },
      ]
    default:
      return [{ item: item("1"), label: "Ida", origin, destination, at: input.scheduledAt }]
  }
}

export function voucherCountForModality(modality: TripModality) {
  return TRIP_MODALITY_VOUCHER_COUNT[modality]
}

/** Recorta los offsets del triplicado a la cantidad de vouchers de la modalidad. */
export function sectionOffsetsForModality(
  modality: TripModality,
  configured: number[] | undefined,
  fallback: number[] = [0, -280, -561],
) {
  const count = voucherCountForModality(modality)
  const base = configured?.length ? configured : fallback
  const offsets = base.slice(0, count)
  while (offsets.length < count) {
    const last = offsets[offsets.length - 1] ?? 0
    offsets.push(last - 280)
  }
  return offsets
}
