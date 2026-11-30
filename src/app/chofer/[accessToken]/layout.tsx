import type { Metadata } from "next"
import { isDriverAccessToken } from "@/lib/driver/token"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ accessToken: string }>
}): Promise<Metadata> {
  const { accessToken } = await params
  if (!isDriverAccessToken(accessToken)) {
    return { title: "App del chofer · Traslados ART" }
  }

  return {
    title: "App del chofer · Traslados ART",
    manifest: `/chofer/${accessToken}/manifest`,
    appleWebApp: {
      capable: true,
      title: "Chofer ART",
      statusBarStyle: "default",
    },
  }
}

export default function DriverTokenLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
