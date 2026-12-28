import Link from "next/link"
import { notFound } from "next/navigation"
import { z } from "zod"
import { ManualTripForm } from "@/components/admin/manual-trip-form"
import { requireUser } from "@/lib/admin/session"
import { APP_TIME_ZONE } from "@/lib/constants"
import { argentinaDateParts } from "@/lib/datetime"

export const metadata = { title: "Editar traslado · NEX-ART" }

function localDateTime(iso: string | null) {
  if (!iso) return ""
  const date = argentinaDateParts(iso)
  if (!date) return ""
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso))
  return `${date.ymd}T${time}`
}

export default async function EditTripPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params
  if (!z.uuid().safeParse(tripId).success) notFound()
  const { supabase } = await requireUser()
  const [{ data: trip, error }, { data: arts, error: artError }, { data: drivers, error: driverError }] =
    await Promise.all([
      supabase.from("trips").select("*").eq("id", tripId).in("status", ["pendiente", "asignado"]).maybeSingle(),
      supabase.from("arts").select("id, name").order("name"),
      supabase.from("drivers").select("id, name, phone, active").order("name"),
    ])
  if (error || artError || driverError) throw new Error("No se pudieron cargar los datos del traslado.")
  if (!trip) notFound()

  return (
    <div className="grid gap-5">
      <div className="space-y-2">
        <Link href="/admin" className="text-sm underline underline-offset-4">Volver a traslados</Link>
        <h1 className="text-2xl font-semibold tracking-tight">Editar traslado</h1>
        <p className="text-sm text-muted-foreground">
          Si cambiás el traslado, el chofer tendrá que volver a confirmar que lo recibió.
        </p>
      </div>
      <ManualTripForm
        arts={arts ?? []}
        drivers={(drivers ?? []).filter((driver) => driver.active || driver.id === trip.driver_id)}
        initial={{
          id: trip.id,
          revision: trip.trip_revision,
          artId: trip.art_id,
          driverId: trip.driver_id,
          modality: trip.trip_modality,
          fields: {
            patient_name: trip.patient_name,
            patient_dni: trip.patient_dni ?? "",
            patient_phone: trip.patient_phone ?? "",
            claim_number: trip.claim_number ?? "",
            order_number: trip.order_number ?? "",
            return_order_number: trip.return_order_number ?? "",
            origin_address: trip.origin_address,
            destination_address: trip.destination_address,
            intermediate_address: trip.intermediate_address ?? "",
            scheduled_local: localDateTime(trip.scheduled_at),
            return_local: localDateTime(trip.return_at),
            include_item: trip.include_item ? "1" : "0",
          },
        }}
      />
    </div>
  )
}
