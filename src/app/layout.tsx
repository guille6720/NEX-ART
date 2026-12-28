import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Traslados ART",
  description:
    "Comprobantes de traslado médico con firma del paciente para aseguradoras de riesgos del trabajo.",
  icons: {
    apple: [{ url: "/icons/nex-art-apple-touch.png", sizes: "180x180", type: "image/png" }],
  },
  ...(process.env.NEXT_PUBLIC_NEX_ART_LOCAL_DEMO === "1"
    ? { robots: { index: false, follow: false } }
    : {}),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          {process.env.NEXT_PUBLIC_NEX_ART_LOCAL_DEMO === "1" && (
            <div className="border-b bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-950">
              Demo de NEX-ART. Usá únicamente datos ficticios.
            </div>
          )}
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
