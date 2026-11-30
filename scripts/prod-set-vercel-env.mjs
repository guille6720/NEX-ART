/**
 * Carga las API keys del proyecto Supabase NEX-ART en Vercel (sin imprimir secretos).
 * Uso: node scripts/prod-set-vercel-env.mjs
 */
import { spawnSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { unlinkSync, writeFileSync } from "node:fs"

const PROJECT_REF = "fkhoquyamkqmxivyltzv"
const APP_URL = "https://nex-art-demo.vercel.app"
const ENVIRONMENTS = ["production", "preview", "development"]

function run(cmd, args, { input } = {}) {
  return spawnSync(cmd, args, {
    input,
    encoding: "utf8",
    shell: true,
    env: process.env,
  })
}

const keysResult = run("npx", [
  "supabase",
  "projects",
  "api-keys",
  "--project-ref",
  PROJECT_REF,
  "-o",
  "json",
])
if (keysResult.status !== 0) {
  console.error("No se pudieron leer las API keys de Supabase.")
  process.exit(1)
}

const keys = JSON.parse(keysResult.stdout)
const anon = keys.find((k) => k.name === "anon")?.api_key
const service = keys.find((k) => k.name === "service_role")?.api_key
if (!anon || !service) {
  console.error("Faltan keys anon o service_role.")
  process.exit(1)
}

const pairs = [
  ["NEXT_PUBLIC_SUPABASE_URL", `https://${PROJECT_REF}.supabase.co`],
  ["NEXT_PUBLIC_SUPABASE_ANON_KEY", anon],
  ["SUPABASE_SERVICE_ROLE_KEY", service],
  ["NEXT_PUBLIC_APP_URL", APP_URL],
  ["EMAIL_WEBHOOK_SECRET", randomBytes(24).toString("hex")],
]

let failed = 0
for (const [name, value] of pairs) {
  const sensitive = !name.startsWith("NEXT_PUBLIC_")
  for (const environment of ENVIRONMENTS) {
    const args = [
      "vercel",
      "env",
      "add",
      name,
      "--environment",
      environment,
      "--value",
      value,
      "--force",
      "--yes",
    ]
    if (sensitive) args.push("--sensitive")
    else args.push("--no-sensitive")
    const result = run("npx", args)
    if (result.status === 0) {
      console.log(`OK ${name} (${environment})`)
    } else {
      failed += 1
      const detail = `${result.stderr || ""}${result.stdout || ""}`
        .replaceAll(value, "[redacted]")
        .slice(0, 240)
      console.log(`FAIL ${name} (${environment}) ${detail}`)
    }
  }
}

try {
  unlinkSync(".tmp-keys.json")
} catch {
  /* ignore */
}

if (failed) {
  console.error(`DONE_WITH_ERRORS ${failed}`)
  process.exit(1)
}

writeFileSync(".vercel-env-ready", "ok\n")
console.log("ENV_DONE")
