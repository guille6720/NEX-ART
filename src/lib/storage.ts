import { APP_TIME_ZONE, STORAGE_BUCKETS } from "@/lib/constants"

export { STORAGE_BUCKETS }

export function browserStorageUrl(signedUrl: string) {
  const demoOrigin = process.env.NEX_ART_DEMO_PUBLIC_URL
  if (!demoOrigin) return signedUrl

  const url = new URL(signedUrl)
  return new URL(url.pathname + url.search, demoOrigin).href
}

export function templateStoragePath(artId: string) {
  return `${artId}/voucher.pdf`
}

/** Carpeta yyyy/mm en hora de Argentina, para que el mes de facturación coincida con el negocio. */
export function voucherStoragePath(artId: string, tripId: string, signedAt: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(signedAt)

  const year = parts.find((part) => part.type === "year")?.value ?? "0000"
  const month = parts.find((part) => part.type === "month")?.value ?? "00"

  return `${artId}/${year}/${month}/${tripId}.pdf`
}
