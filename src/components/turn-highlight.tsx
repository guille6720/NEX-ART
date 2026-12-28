import { CalendarDays } from "lucide-react"
import { argentinaTurn } from "@/lib/datetime"
import { cn } from "cn"

/** Franja con la fecha y la hora del turno en grande. */
export function TurnHighlight({
  iso,
  label = "Turno",
  tone = "primary",
}: {
  iso: string
  label?: string
  tone?: "primary" | "soft"
}) {
  const { day, time } = argentinaTurn(iso)

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 px-4 py-3",
        tone === "primary" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <CalendarDays className="size-5 shrink-0" aria-hidden />
        <div className="min-w-0">
          <p className="text-xs font-semibold">{label}</p>
          <p className="text-base leading-snug font-bold">{day}</p>
        </div>
      </div>
      {time ? (
        <p className="shrink-0 text-2xl font-bold tabular-nums">{time}</p>
      ) : (
        <p className="shrink-0 text-sm font-semibold">Sin hora</p>
      )}
    </div>
  )
}
