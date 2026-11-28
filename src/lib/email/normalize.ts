import { createHash } from "node:crypto"
import type { EmailWebhookInput } from "@/lib/email/schema"

export function htmlToPlainText(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/tr>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim()
}

export function normalizeEmailPayload(input: EmailWebhookInput) {
  const fromObject = typeof input.from === "object" && input.from ? input.from : null
  const fromString = typeof input.from === "string" ? input.from : null
  const parsedFrom = fromString ? parseAddress(fromString) : null

  const fromEmail = (
    input.from_email ||
    fromObject?.email ||
    parsedFrom?.email ||
    ""
  )
    .trim()
    .toLowerCase()

  const fromName = (input.from_name || fromObject?.name || parsedFrom?.name || "")
    .trim()
    .slice(0, 200)

  const subject = (input.subject ?? "").trim()
  const bodyHtml = (input.html ?? input.body_html ?? "").trim()
  const bodyText = ((input.text ?? input.body_text ?? "").trim() ||
    (bodyHtml ? htmlToPlainText(bodyHtml) : "")).slice(0, 100_000)

  const messageId = (input.message_id ?? "").trim() || null
  const receivedAt = input.received_at ?? null

  const idempotencyKey =
    (input.idempotency_key ?? "").trim() ||
    messageId ||
    createHash("sha256")
      .update(
        JSON.stringify({
          fromEmail,
          subject,
          bodyText: bodyText.slice(0, 4000),
          receivedAt,
        }),
      )
      .digest("hex")

  return {
    messageId,
    idempotencyKey,
    fromEmail: fromEmail || null,
    fromName: fromName || null,
    subject: subject || null,
    bodyText,
    bodyHtml: bodyHtml || null,
    receivedAt,
    artIdHint: input.art_id ?? null,
  }
}

function parseAddress(value: string) {
  const match = /^(?:(.+?)\s*)?<([^>]+)>$/.exec(value.trim())
  if (match) {
    return {
      name: match[1]?.replace(/^["']|["']$/g, "").trim() || null,
      email: match[2].trim().toLowerCase(),
    }
  }
  if (value.includes("@")) {
    return { name: null, email: value.trim().toLowerCase() }
  }
  return null
}
