import { connection } from "next/server"
import { InstallHint } from "@/components/driver/install-hint"
import { DriverTripList } from "@/components/driver/trip-list"
import {
  getDriverByAccessToken,
  isDriverAccessToken,
  listDriverTrips,
} from "@/lib/driver/access"

export const instant = false

export default async function DriverHomePage({
  params,
}: {
  params: Promise<{ accessToken: string }>
}) {
  await connection()
  const { accessToken } = await params

  if (!isDriverAccessToken(accessToken)) {
    return <DriverError title="Enlace inválido" body="Pedile al administrador un link nuevo de la app." />
  }

  const driver = await getDriverByAccessToken(accessToken)
  if (!driver) {
    return (
      <DriverError
        title="No encontramos tu app"
        body="El enlace no existe o el chofer está inactivo. Pedile uno nuevo al administrador."
      />
    )
  }

  const trips = await listDriverTrips(driver.id)
  const pending = trips.filter((trip) => trip.status === "pendiente" || trip.status === "asignado")
  const done = trips.filter((trip) => trip.status === "firmado")

  return (
    <main className="min-h-full bg-neutral-100 text-neutral-950">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-6 pb-12">
        <header className="grid gap-1">
          <p className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
            App del chofer
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">{driver.name}</h1>
          <p className="text-sm leading-6 text-neutral-600">
            Acá ves los viajes que te asignan. Cuando firmás, el administrador recibe el voucher
            confirmado.
          </p>
        </header>

        <InstallHint />
        <DriverTripList accessToken={accessToken} pending={pending} done={done} />
      </div>
    </main>
  )
}

function DriverError({ title, body }: { title: string; body: string }) {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-3 px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">{title}</h1>
      <p className="text-sm leading-6 text-neutral-600">{body}</p>
    </main>
  )
}
