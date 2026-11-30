import Link from "next/link"
import { FileArchive, FileSpreadsheet, PenLine } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "cn"

const modules = [
  {
    icon: FileSpreadsheet,
    title: "Carga de traslados",
    text: "Excel, alta manual o texto de mail de la ART. Cada viaje recibe un token propio.",
  },
  {
    icon: PenLine,
    title: "App del chofer",
    text: "Le enviás el link de la app, le asignás viajes y el paciente firma en el celular. El voucher queda en el panel.",
  },
  {
    icon: FileArchive,
    title: "Comprobante y facturación",
    text: "El PDF de la ART queda sellado con los datos y la firma, listo para bajar por mes.",
  },
]

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-10 px-6 py-16">
      <div className="space-y-3">
        <p className="text-sm font-medium tracking-wide text-muted-foreground">
          Traslados ART
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Comprobantes de traslado con firma del paciente
        </h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">
          El panel carga traslados por web, Excel o email, firma en /v/token y exporta PDF en ZIP.
        </p>
      </div>
      <div>
        <Link href="/admin" className={cn(buttonVariants())}>
          Entrar al panel
        </Link>
      </div>

      <ul className="grid gap-4 sm:grid-cols-3">
        {modules.map((module) => (
          <li
            key={module.title}
            className="rounded-xl border bg-card p-4 text-card-foreground"
          >
            <module.icon className="mb-3 size-5 text-foreground" aria-hidden />
            <h2 className="text-sm font-medium">{module.title}</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {module.text}
            </p>
          </li>
        ))}
      </ul>
    </main>
  )
}
