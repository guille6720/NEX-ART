import { normalizeHeader } from "@/lib/admin/normalize"

export type ArtMatchCandidate = {
  id: string
  name: string
  cuit: string | null
  inbound_emails: string[]
}

export function resolveArtFromEmail(input: {
  arts: ArtMatchCandidate[]
  fromEmail: string | null
  artIdHint: string | null
  artNameHint: string | null
  artCuitHint: string | null
  subject: string | null
  bodyText: string
}) {
  if (input.artIdHint) {
    const exact = input.arts.find((art) => art.id === input.artIdHint)
    if (exact) return { art: exact, confidence: "exact_id" as const }
  }

  if (input.artCuitHint) {
    const byCuit = input.arts.filter((art) => art.cuit && art.cuit === input.artCuitHint)
    if (byCuit.length === 1) return { art: byCuit[0], confidence: "cuit" as const }
  }

  if (input.fromEmail) {
    const bySender = input.arts.filter((art) =>
      matchesInbound(input.fromEmail!, art.inbound_emails),
    )
    if (bySender.length === 1) return { art: bySender[0], confidence: "sender" as const }
  }

  const nameHint = input.artNameHint ? normalizeHeader(input.artNameHint) : ""
  if (nameHint) {
    const byName = input.arts.filter((art) => {
      const name = normalizeHeader(art.name)
      return name === nameHint || name.includes(nameHint) || nameHint.includes(name)
    })
    if (byName.length === 1) return { art: byName[0], confidence: "name" as const }
  }

  const corpus = normalizeHeader(`${input.subject ?? ""}\n${input.bodyText}`)
  const mentioned = input.arts.filter((art) => {
    const name = normalizeHeader(art.name)
    return name.length >= 4 && corpus.includes(name)
  })
  if (mentioned.length === 1) return { art: mentioned[0], confidence: "corpus" as const }

  return { art: null, confidence: "none" as const }
}

function matchesInbound(fromEmail: string, inbound: string[]) {
  const email = fromEmail.trim().toLowerCase()
  const domain = email.includes("@") ? email.split("@")[1] : ""

  return inbound.some((entry) => {
    const value = entry.trim().toLowerCase()
    if (!value) return false
    if (value.startsWith("@")) return domain === value.slice(1)
    if (value.includes("@")) return email === value
    return domain === value
  })
}

export function parseInboundEmailsInput(value: string) {
  return [
    ...new Set(
      value
        .split(/[\n,;]+/)
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean),
    ),
  ].slice(0, 30)
}
