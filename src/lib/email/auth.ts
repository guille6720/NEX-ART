import { createHash, timingSafeEqual } from "node:crypto"

export const EMAIL_WEBHOOK_MAX_BODY_BYTES = 512 * 1024

export function getEmailWebhookSecret() {
  const value = process.env.EMAIL_WEBHOOK_SECRET?.trim()
  if (!value) {
    throw new Error("Falta EMAIL_WEBHOOK_SECRET en el entorno.")
  }
  return value
}

/**
 * Compara el secret hasheando ambos lados a SHA-256 y usando timingSafeEqual.
 * Así no se filtra la longitud del secret con un early-return.
 */
export function isValidWebhookSecret(headerValue: string | null) {
  if (!headerValue) return false

  try {
    const expected = getEmailWebhookSecret()
    const provided = headerValue.trim()
    if (!provided) return false

    const expectedDigest = createHash("sha256").update(expected, "utf8").digest()
    const providedDigest = createHash("sha256").update(provided, "utf8").digest()
    return timingSafeEqual(expectedDigest, providedDigest)
  } catch {
    return false
  }
}
