import { DriverManager } from "@/components/admin/driver-manager"
import { requireUser } from "@/lib/admin/session"

export const metadata = {
  title: "Choferes · Traslados ART",
}

export default async function DriversPage() {
  const { supabase } = await requireUser()
  const { data: drivers, error } = await supabase
    .from("drivers")
    .select("*")
    .order("active", { ascending: false })
    .order("name")

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Choferes</h1>
        <p className="text-sm text-muted-foreground">
          Particulares y agencias. Solo los activos aparecen para asignar un traslado.
        </p>
      </div>
      {error ? (
        <p className="text-sm text-destructive">{error.message}</p>
      ) : (
        <DriverManager drivers={drivers ?? []} />
      )}
    </div>
  )
}
