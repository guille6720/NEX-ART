import { NextResponse } from "next/server"
import {
  EMAIL_WEBHOOK_MAX_BODY_BYTES,
  isValidWebhookSecret,
} from "@/lib/email/auth"
import { processInboundEmail } from "@/lib/email/process"
import { emailWebhookSchema } from "@/lib/email/schema"

export async function POST(request: Request) {
  const secret =
    request.headers.get("x-webhook-secret") ??
    request.headers.get("X-Webhook-Secret")

  if (!isValidWebhookSecret(secret)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 })
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0")
  if (Number.isFinite(contentLength) && contentLength > EMAIL_WEBHOOK_MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "El cuerpo del webhook supera el tamaño máximo (512 KB)." },
      { status: 413 },
    )
  }

  let raw: string
  try {
    raw = await request.text()
  } catch {
    return NextResponse.json({ error: "No se pudo leer el cuerpo." }, { status: 400 })
  }

  if (raw.length > EMAIL_WEBHOOK_MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "El cuerpo del webhook supera el tamaño máximo (512 KB)." },
      { status: 413 },
    )
  }

  let json: unknown
  try {
    json = JSON.parse(raw) as unknown
  } catch {
    return NextResponse.json({ error: "El cuerpo no es JSON válido." }, { status: 400 })
  }

  const parsed = emailWebhookSchema.safeParse(json)
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Payload inválido.",
      },
      { status: 400 },
    )
  }

  try {
    const result = await processInboundEmail(parsed.data, json)
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }

    return NextResponse.json({
      ok: true,
      duplicate: result.duplicate,
      status: result.status,
      intake_id: result.intake_id,
      trip_id: result.trip_id,
      trip_token: result.trip_token,
      issues: result.issues,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo procesar el correo."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
