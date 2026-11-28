import { ExcelImport } from "@/components/admin/excel-import"
import { ManualTripForm } from "@/components/admin/manual-trip-form"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { requireUser } from "@/lib/admin/session"

export const metadata = {
  title: "Cargar traslados · Traslados ART",
}

export default async function NewTripPage() {
  const { supabase } = await requireUser()
  const [{ data: arts }, { data: drivers }] = await Promise.all([
    supabase.from("arts").select("id, name").order("name"),
    supabase.from("drivers").select("id, name, phone").eq("active", true).order("name"),
  ])

  const artOptions = arts ?? []
  const driverOptions = drivers ?? []

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cargar traslados</h1>
        <p className="text-sm text-muted-foreground">
          El alta manual queda marcada como web. La planilla, como excel. Cada viaje recibe su enlace /v/token.
        </p>
      </div>
      <Tabs defaultValue="web">
        <TabsList>
          <TabsTrigger value="web">Carga manual</TabsTrigger>
          <TabsTrigger value="excel">Excel</TabsTrigger>
        </TabsList>
        <TabsContent value="web" className="pt-4">
          <ManualTripForm arts={artOptions} drivers={driverOptions} />
        </TabsContent>
        <TabsContent value="excel" className="pt-4">
          <ExcelImport arts={artOptions} drivers={driverOptions} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
