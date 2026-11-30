import { NextResponse } from "next/server"
import { isDriverAccessToken } from "@/lib/driver/token"

export async function GET(
  _request: Request,
  context: { params: Promise<{ accessToken: string }> },
) {
  const { accessToken } = await context.params
  if (!isDriverAccessToken(accessToken)) {
    return NextResponse.json({ error: "Token inválido" }, { status: 404 })
  }

  const manifest = {
    name: "Traslados ART · Chofer",
    short_name: "Chofer ART",
    description: "Viajes asignados y firma de comprobantes de traslado.",
    start_url: `/chofer/${accessToken}`,
    scope: "/chofer/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0f172a",
    theme_color: "#0f172a",
    lang: "es-AR",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
    ],
  }

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  })
}
