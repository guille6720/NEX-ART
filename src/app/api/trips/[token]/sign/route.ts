import { NextResponse } from "next/server"
import { signTripBodySchema } from "@/lib/public/sign-schema"
import { signTripByToken } from "@/lib/public/sign-trip"
import { isPublicTripToken } from "@/lib/public/token"

type RouteContext = {
  params: Promise<{ token: string }>
}

export async function POST(request: Request, context: RouteContext) {
  const { token } = await context.params
  if (!isPublicTripToken(token)) {
    return NextResponse.json(
      { error: "Comprobante no encontrado o enlace inválido." },
      { status: 404 },
    )
  }

  let json: unknown
  try {
    json = await request.json()
  } catch {
    return NextResponse.json({ error: "El cuerpo de la solicitud no es válido." }, { status: 400 })
  }

  const parsed = signTripBodySchema.safeParse(json)
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "Revisá los datos de la firma antes de continuar."
    return NextResponse.json({ error: message }, { status: 400 })
  }

  const result = await signTripByToken(token, parsed.data)
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  return NextResponse.json({
    ok: true,
    signed_pdf_path: result.signedPdfPath,
  })
}
