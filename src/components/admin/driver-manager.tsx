"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { saveDriver } from "@/app/admin/actions/drivers"
import { DriverAppShare } from "@/components/admin/driver-app-share"
import { Field, controlClassName } from "@/components/admin/field"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DRIVER_TYPE_LABELS } from "@/lib/admin/labels"
import type { Driver, DriverType } from "@/types/database"

const emptyForm = {
  id: null as string | null,
  name: "",
  type: "particular" as DriverType,
  phone: "",
  active: true,
}

export function DriverManager({ drivers }: { drivers: Driver[] }) {
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function submit() {
    setError(null)
    startTransition(async () => {
      const result = await saveDriver({
        id: form.id,
        name: form.name,
        type: form.type,
        phone: form.phone.trim() || null,
        active: form.active,
      })
      if (!result.ok) {
        setError(result.error)
        return
      }
      toast.success(form.id ? "Chofer actualizado" : "Chofer creado")
      setForm(emptyForm)
    })
  }

  function toggle(driver: Driver) {
    startTransition(async () => {
      const result = await saveDriver({
        id: driver.id,
        name: driver.name,
        type: driver.type,
        phone: driver.phone,
        active: !driver.active,
      })
      if (!result.ok) toast.error(result.error)
    })
  }

  return (
    <div className="grid gap-6">
      <div className="grid gap-3 rounded-2xl border bg-card p-4 shadow-sm">
        <h2 className="text-sm font-medium">{form.id ? "Editar chofer" : "Nuevo chofer"}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre" htmlFor="driver-name">
            <Input
              id="driver-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </Field>
          <Field label="Teléfono" htmlFor="driver-phone">
            <Input
              id="driver-phone"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              placeholder="11 5555 5555"
            />
          </Field>
          <Field label="Tipo" htmlFor="driver-type">
            <select
              id="driver-type"
              className={controlClassName}
              value={form.type}
              onChange={(event) => setForm({ ...form, type: event.target.value as DriverType })}
            >
              <option value="particular">Particular</option>
              <option value="agencia">Agencia</option>
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm sm:mt-6">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) => setForm({ ...form, active: event.target.checked })}
            />
            Activo
          </label>
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div className="flex gap-2">
          <Button type="button" onClick={submit} disabled={pending}>
            {pending ? "Guardando…" : form.id ? "Guardar cambios" : "Crear chofer"}
          </Button>
          {form.id ? (
            <Button type="button" variant="outline" onClick={() => setForm(emptyForm)}>
              Cancelar
            </Button>
          ) : null}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Nombre</th>
              <th className="px-3 py-2 font-medium">Tipo</th>
              <th className="px-3 py-2 font-medium">Teléfono</th>
              <th className="px-3 py-2 font-medium">App celular</th>
              <th className="px-3 py-2 font-medium">Estado</th>
              <th className="px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {drivers.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-muted-foreground" colSpan={6}>
                  Todavía no hay choferes.
                </td>
              </tr>
            ) : (
              drivers.map((driver) => (
                <tr key={driver.id} className="border-t">
                  <td className="px-3 py-2 font-medium">{driver.name}</td>
                  <td className="px-3 py-2">{DRIVER_TYPE_LABELS[driver.type]}</td>
                  <td className="px-3 py-2">{driver.phone || "—"}</td>
                  <td className="px-3 py-2">
                    {driver.access_token ? (
                      <DriverAppShare
                        name={driver.name}
                        accessToken={driver.access_token}
                        phone={driver.phone}
                      />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <Badge variant={driver.active ? "secondary" : "outline"}>
                      {driver.active ? "Activo" : "Inactivo"}
                    </Badge>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setForm({
                            id: driver.id,
                            name: driver.name,
                            type: driver.type,
                            phone: driver.phone ?? "",
                            active: driver.active,
                          })
                        }
                      >
                        Editar
                      </Button>
                      <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => toggle(driver)}>
                        {driver.active ? "Desactivar" : "Activar"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
