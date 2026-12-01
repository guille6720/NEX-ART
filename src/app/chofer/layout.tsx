import type { Metadata, Viewport } from "next"
import { RegisterServiceWorker } from "@/components/driver/register-sw"
import { NexArtLogo } from "@/components/nex-art-logo"

export const metadata: Metadata = {
  title: "App del chofer · Traslados ART",
  description: "Viajes asignados y firma de comprobantes.",
  applicationName: "Chofer ART",
  appleWebApp: {
    capable: true,
    title: "Chofer ART",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
}

export default function DriverAppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <RegisterServiceWorker />
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto w-full max-w-md px-4 py-2">
          <NexArtLogo />
        </div>
      </header>
      {children}
    </>
  )
}
