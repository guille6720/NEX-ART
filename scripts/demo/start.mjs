import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";
import { PDFDocument } from "pdf-lib";
import { startBackend } from "./backend.mjs";
import { startPublicDemoProxy } from "./forward.mjs";
import {
  ANON_KEY,
  API_URL,
  APP_PORT,
  APP_URL,
  DRIVER_ACCESS_TOKEN,
  EMAIL,
  HOST,
  PASSWORD,
  PHONE_TRIP_TOKEN,
  SERVICE_KEY,
  WEBHOOK_SECRET,
} from "./config.mjs";

const require = createRequire(import.meta.url);
const next = require.resolve("next/dist/bin/next");
const { values } = parseArgs({ options: { voucher: { type: "string" }, "public-url": { type: "string" } } });
const publicUrl = values["public-url"] ? new URL(values["public-url"]) : null;
if (publicUrl && (publicUrl.protocol !== "https:" || publicUrl.href !== `${publicUrl.origin}/`)) {
  throw new Error("Usá una URL HTTPS sin ruta para la demo online.");
}
const url = publicUrl?.origin ?? APP_URL;
// Misma clave fija en local y ngrok: si cambia en cada reinicio nadie puede entrar.
const password = process.env.NEX_ART_DEMO_PASSWORD?.trim() || PASSWORD;
const template = values.voucher ? await readFile(values.voucher) : undefined;
if (template) await PDFDocument.load(template);
const env = {
  ...process.env,
  NEX_ART_LOCAL_DEMO: "1",
  NEXT_PUBLIC_NEX_ART_LOCAL_DEMO: "1",
  NEXT_PUBLIC_NEX_ART_DEMO_PUBLIC: publicUrl ? "1" : "",
  NEXT_PUBLIC_APP_URL: url,
  NEX_ART_DEMO_PUBLIC_URL: publicUrl?.origin ?? "",
  NEXT_PUBLIC_SUPABASE_URL: API_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  EMAIL_WEBHOOK_SECRET: WEBHOOK_SECRET,
};

const backend = await startBackend(template, password, { seedPhoneTrip: Boolean(publicUrl) });
let proxy;
let nextProcess;
function runNext(args) {
  return new Promise((resolve, reject) => {
    nextProcess = spawn(process.execPath, [next, ...args], { env, stdio: "inherit" });
    nextProcess.once("error", reject);
    nextProcess.once("exit", (code) => resolve(code ?? 1));
  });
}

function stop() {
  nextProcess?.kill();
  proxy?.close();
  backend.close();
}

process.once("SIGINT", stop);
process.once("SIGTERM", stop);
try {
  const buildCode = await runNext(["build"]);
  if (buildCode !== 0) {
    process.exitCode = buildCode;
  } else {
    if (publicUrl) proxy = await startPublicDemoProxy(publicUrl);
    console.log(`\nDemo de NEX-ART: ${url}/admin/login`);
    console.log(`Usuario de prueba: ${EMAIL} · Contraseña de prueba: ${password}`);
    if (publicUrl) {
      const signUrl = `${url}/v/${PHONE_TRIP_TOKEN}`;
      const driverAppUrl = `${url}/chofer/${DRIVER_ACCESS_TOKEN}`;
      console.log(`\nApp del chofer (instalar en el celular):`);
      console.log(`  ${driverAppUrl}`);
      console.log(`\nTraslado de prueba:`);
      console.log(`  Firma directa: ${signUrl}`);
      console.log(`  (En el túnel gratuito de ngrok puede aparecer un aviso; tocá Visit Site.)\n`);
    } else {
      console.log(`App del chofer: ${url}/chofer/${DRIVER_ACCESS_TOKEN}\n`);
    }
    process.exitCode = await runNext(["start", "--hostname", HOST, "--port", String(APP_PORT)]);
  }
} finally {
  proxy?.close();
  backend.close();
}
