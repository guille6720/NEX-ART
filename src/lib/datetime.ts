import { APP_TIME_ZONE } from "@/lib/constants"

export function pad(value: number, length = 2) {
  return String(value).padStart(length, "0")
}

export function argentinaLocalInputToIso(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null
  return buildArgentinaIso(
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
  )
}

/** Acepta `YYYY-MM-DD` o `YYYY-MM-DDTHH:mm`. Sin hora usa 00:00 (no se estampa en el voucher). */
export function argentinaDateOrDateTimeToIso(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return argentinaLocalInputToIso(`${trimmed}T00:00`)
  }
  return argentinaLocalInputToIso(trimmed)
}

export function combineArgentinaDateAndTime(date: string, time?: string | null) {
  const day = date.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  const clock = (time ?? "").trim()
  if (!clock) return argentinaLocalInputToIso(`${day}T00:00`)
  if (!/^\d{2}:\d{2}$/.test(clock)) return null
  return argentinaLocalInputToIso(`${day}T${clock}`)
}

/** True si el ISO tiene hora distinta de 00:00 en Argentina (hora cargada a propósito). */
export function argentinaIsoHasClock(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return false
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00"
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00"
  return !(hour === "00" && minute === "00")
}

export function buildArgentinaIso(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
) {
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null
  }

  const iso = `${pad(year, 4)}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00-03:00`
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value

  if (
    read("year") !== pad(year, 4) ||
    read("month") !== pad(month) ||
    read("day") !== pad(day) ||
    read("hour") !== pad(hour) ||
    read("minute") !== pad(minute)
  ) {
    return null
  }

  return date.toISOString()
}

export function formatArgentina(iso: string, withTime = true) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso

  return new Intl.DateTimeFormat("es-AR", {
    timeZone: APP_TIME_ZONE,
    dateStyle: "short",
    ...(withTime ? { timeStyle: "short" } : {}),
  }).format(date)
}

/** Fecha en palabras y hora separada, para destacar el turno. `time` es null si no se cargó hora. */
export function argentinaTurn(iso: string, weekday: "long" | "short" = "long") {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return { day: iso, time: null }

  const day = new Intl.DateTimeFormat("es-AR", {
    timeZone: APP_TIME_ZONE,
    weekday,
    day: "numeric",
    month: weekday,
  }).format(date)
  const time = new Intl.DateTimeFormat("es-AR", {
    timeZone: APP_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date)

  return {
    day: (day.charAt(0).toUpperCase() + day.slice(1)).replace(",", ""),
    time: argentinaIsoHasClock(iso) ? time : null,
  }
}

export function argentinaDayStartIso(date: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) return null
  return buildArgentinaIso(Number(match[1]), Number(match[2]), Number(match[3]), 0, 0)
}

export function argentinaDayEndIso(date: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) return null
  const start = buildArgentinaIso(
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    0,
    0,
  )
  if (!start) return null
  return new Date(new Date(start).getTime() + 24 * 60 * 60 * 1000 - 1).toISOString()
}

/** Primer y último día del mes calendario en Argentina (YYYY-MM). */
export function argentinaMonthRange(month: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(month)
  if (!match) return null
  const year = Number(match[1])
  const monthNumber = Number(match[2])
  if (monthNumber < 1 || monthNumber > 12) return null

  const from = `${pad(year, 4)}-${pad(monthNumber)}-01`
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const to = `${pad(year, 4)}-${pad(monthNumber)}-${pad(lastDay)}`
  return { from, to }
}

/** Interpreta textos de fecha comunes en planillas y mails ART (hora Argentina). */
export function parseArgentinaDateTimeText(value: string) {
  const text = value.trim()
  if (!text) return null

  const dayFirst =
    /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::\d{2})?)?$/.exec(
      text,
    )
  if (dayFirst) {
    return buildArgentinaIso(
      Number(dayFirst[3]),
      Number(dayFirst[2]),
      Number(dayFirst[1]),
      dayFirst[4] ? Number(dayFirst[4]) : 0,
      dayFirst[5] ? Number(dayFirst[5]) : 0,
    )
  }

  const yearFirst =
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::\d{2})?)?$/.exec(text)
  if (yearFirst) {
    return buildArgentinaIso(
      Number(yearFirst[1]),
      Number(yearFirst[2]),
      Number(yearFirst[3]),
      yearFirst[4] ? Number(yearFirst[4]) : 0,
      yearFirst[5] ? Number(yearFirst[5]) : 0,
    )
  }

  const spanish =
    /^(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})(?:\s+(?:a\s+las\s+)?(\d{1,2}):(\d{2}))?$/i.exec(
      text,
    )
  if (spanish) {
    const month = spanishMonthNumber(spanish[2])
    if (!month) return null
    return buildArgentinaIso(
      Number(spanish[3]),
      month,
      Number(spanish[1]),
      spanish[4] ? Number(spanish[4]) : 0,
      spanish[5] ? Number(spanish[5]) : 0,
    )
  }

  return null
}

function spanishMonthNumber(value: string) {
  const key = value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
  const months: Record<string, number> = {
    enero: 1,
    febrero: 2,
    marzo: 3,
    abril: 4,
    mayo: 5,
    junio: 6,
    julio: 7,
    agosto: 8,
    septiembre: 9,
    setiembre: 9,
    octubre: 10,
    noviembre: 11,
    diciembre: 12,
  }
  return months[key] ?? null
}

export function argentinaDateParts(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value

  const year = read("year")
  const month = read("month")
  const day = read("day")
  if (!year || !month || !day) return null
  return { year, month, day, ymd: `${year}-${month}-${day}` }
}
