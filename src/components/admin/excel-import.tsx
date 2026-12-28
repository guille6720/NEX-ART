"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { importTrips } from "@/app/admin/actions/trips"
import { Field, controlClassName } from "@/components/admin/field"
import { TripShareButtons } from "@/components/admin/trip-share-buttons"
import { Button } from "@/components/ui/button"
import {
  IMPORT_FIELDS,
  readSpreadsheet,
  rowsFromMapping,
  type ColumnMapping,
  type ParsedSheetRow,
  type SheetRowSource,
} from "@/lib/admin/excel"
import { formatArgentina } from "@/lib/datetime"
import type { CreatedTripLink } from "@/app/admin/actions/trips"

export function ExcelImport({
  arts,
  drivers,
}: {
  arts: { id: string; name: string }[]
  drivers: { id: string; name: string; phone: string | null; access_token?: string }[]
}) {
  const [headers, setHeaders] = useState<string[]>([])
  const [sources, setSources] = useState<SheetRowSource[]>([])
  const [mapping, setMapping] = useState<ColumnMapping>({})
  const [rows, setRows] = useState<ParsedSheetRow[]>([])
  const [truncated, setTruncated] = useState(false)
  const [formatLabel, setFormatLabel] = useState<string | null>(null)
  const [artId, setArtId] = useState(arts[0]?.id ?? "")
  const [driverId, setDriverId] = useState("")
  const [fileError, setFileError] = useState<string | null>(null)
  const [created, setCreated] = useState<CreatedTripLink[]>([])
  const [failed, setFailed] = useState<{ row: number; error: string }[]>([])
  const [pending, startTransition] = useTransition()

  const validRows = useMemo(
    () => rows.filter((row) => !row.error && row.scheduled_at),
    [rows],
  )

  async function onFiles(list: FileList | null) {
    setCreated([])
    setFailed([])
    setFileError(null)
    setFormatLabel(null)
    if (!list?.length) return
    try {
      const preview = await readSpreadsheet([...list])
      setHeaders(preview.headers)
      setSources(preview.sources)
      setMapping(preview.mapping)
      setRows(preview.rows)
      setTruncated(preview.truncated)
      setFormatLabel(preview.formatLabel ?? null)
    } catch (error) {
      setHeaders([])
      setSources([])
      setRows([])
      setFileError(error instanceof Error ? error.message : "No se pudo leer el archivo.")
    }
  }

  function updateMapping(field: (typeof IMPORT_FIELDS)[number]["key"], header: string) {
    const next = { ...mapping, [field]: header || undefined }
    setMapping(next)
    setRows(rowsFromMapping(sources, next))
  }

  function submit() {
    startTransition(async () => {
      const result = await importTrips({
        art_id: artId,
        driver_id: driverId || null,
        rows: validRows.map((row) => ({
          row: row.row,
          patient_name: row.patient_name,
          patient_dni: row.patient_dni,
          patient_phone: row.patient_phone,
          claim_number: row.claim_number,
          order_number: row.order_number,
          origin_address: row.origin_address,
          destination_address: row.destination_address,
          scheduled_at: row.scheduled_at,
          trip_modality: row.trip_modality,
        })),
      })

      if (!result.ok) {
        toast.error(result.error)
        setCreated([])
        setFailed([])
        return
      }

      setCreated(result.data.created)
      setFailed(result.data.failed)
      toast.success(`${result.data.created.length} traslados creados`)
    })
  }

  return (
    <div className="grid gap-5">
      {arts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Primero cargá una ART en <Link className="underline" href="/admin/arts">ARTs</Link>.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ART de esta planilla" htmlFor="excel_art">
            <select
              id="excel_art"
              className={controlClassName}
              value={artId}
              onChange={(event) => setArtId(event.target.value)}
            >
              {arts.map((art) => (
                <option key={art.id} value={art.id}>
                  {art.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Chofer para todas las filas" htmlFor="excel_driver">
            <select
              id="excel_driver"
              className={controlClassName}
              value={driverId}
              onChange={(event) => setDriverId(event.target.value)}
            >
              <option value="">Sin asignar</option>
              {drivers.map((driver) => (
                <option key={driver.id} value={driver.id}>
                  {driver.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      <Field label="Planilla / export RadGrid" htmlFor="spreadsheet">
        <input
          id="spreadsheet"
          type="file"
          multiple
          accept=".xlsx,.xls,.csv,.htm,.html,text/csv,text/html,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="text-sm file:mr-3 file:rounded-lg file:border file:bg-muted file:px-3 file:py-1.5"
          onChange={(event) => onFiles(event.target.files)}
        />
      </Field>
      <p className="text-xs text-muted-foreground">
        Sirve .xlsx/.xls/.csv o el export HTML de RadGrid. Si bajaste RadGridExport.xls con su carpeta
        _archivos, subí sheet001.htm (o los dos juntos). Hasta 8 MB y 2000 filas. Fechas dd/mm/aaaa en
        hora Argentina.
      </p>
      {formatLabel ? (
        <p className="text-xs text-muted-foreground">Formato detectado: {formatLabel}</p>
      ) : null}
      {fileError ? <p className="text-sm text-destructive">{fileError}</p> : null}
      {truncated ? (
        <p className="text-sm text-muted-foreground">
          El archivo tiene más de 2000 filas. Esta carga usa las primeras 2000.
        </p>
      ) : null}

      {headers.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {IMPORT_FIELDS.map((field) => (
            <Field key={field.key} label={field.label} htmlFor={`map-${field.key}`}>
              <select
                id={`map-${field.key}`}
                className={controlClassName}
                value={mapping[field.key] ?? ""}
                onChange={(event) => updateMapping(field.key, event.target.value)}
              >
                <option value="">No usar</option>
                {headers.map((header) => (
                  <option key={header} value={header}>
                    {header}
                  </option>
                ))}
              </select>
            </Field>
          ))}
        </div>
      ) : null}

      {rows.length > 0 ? (
        <div className="grid gap-3">
          <p className="text-sm">
            {validRows.length} de {rows.length} filas listas para crear.
          </p>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Fila</th>
                  <th className="px-3 py-2 font-medium">Paciente</th>
                  <th className="px-3 py-2 font-medium">Siniestro</th>
                  <th className="px-3 py-2 font-medium">Tramo</th>
                  <th className="px-3 py-2 font-medium">Fecha</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 12).map((row) => (
                  <tr key={row.row} className="border-t">
                    <td className="px-3 py-2">{row.row}</td>
                    <td className="px-3 py-2">{row.patient_name || "—"}</td>
                    <td className="px-3 py-2">{row.claim_number || "—"}</td>
                    <td className="px-3 py-2">
                      {row.trip_modality === "solo_retorno" ? "Vuelta" : "Ida"}
                    </td>
                    <td className="px-3 py-2">
                      {row.scheduled_at ? formatArgentina(row.scheduled_at) : "—"}
                    </td>
                    <td className={`px-3 py-2 ${row.error ? "text-destructive" : "text-muted-foreground"}`}>
                      {row.error ?? "Lista"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 12 ? (
            <p className="text-xs text-muted-foreground">Mostrando 12 de {rows.length} filas.</p>
          ) : null}
          <div>
            <Button type="button" disabled={pending || validRows.length === 0 || !artId} onClick={submit}>
              {pending ? "Importando…" : `Crear ${validRows.length} traslados`}
            </Button>
          </div>
        </div>
      ) : null}

      {created.length > 0 ? (
        <div className="grid gap-2">
          <p className="text-sm font-medium">Enlaces generados</p>
          <ul className="divide-y rounded-lg border">
            {created.map((trip) => (
              <li key={trip.token} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>
                  {trip.patient_name} · {trip.claim_number}
                </span>
                <TripShareButtons
                  token={trip.token}
                  patientName={trip.patient_name}
                  scheduledAt={trip.scheduled_at}
                  phone={drivers.find((driver) => driver.id === trip.driver_id)?.phone}
                  driverAccess={drivers.find((driver) => driver.id === trip.driver_id)?.access_token}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {failed.length > 0 ? (
        <ul className="grid gap-1 text-sm text-destructive">
          {failed.slice(0, 8).map((item) => (
            <li key={item.row}>
              Fila {item.row}: {item.error}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
