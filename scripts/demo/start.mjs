import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";
import { PDFDocument } from "pdf-lib";
import { startBackend } from "./backend.mjs";
import { ANON_KEY, API_URL, APP_PORT, APP_URL, EMAIL, HOST, PASSWORD, SERVICE_KEY, WEBHOOK_SECRET } from "./config.mjs";

const require = createRequire(import.meta.url);
const next = require.resolve("next/dist/bin/next");
const { values } = parseArgs({ options: { voucher: { type: "string" } } });
const template = values.voucher ? await readFile(values.voucher) : undefined;
if (template) await PDFDocument.load(template);
const env = {
  ...process.env,
  NEX_ART_LOCAL_DEMO: "1",
  NEXT_PUBLIC_NEX_ART_LOCAL_DEMO: "1",
  NEXT_PUBLIC_APP_URL: APP_URL,
  NEXT_PUBLIC_SUPABASE_URL: API_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  EMAIL_WEBHOOK_SECRET: WEBHOOK_SECRET,
};

const backend = await startBackend(template);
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
  backend.close();
}

process.once("SIGINT", stop);
process.once("SIGTERM", stop);
try {
  const buildCode = await runNext(["build"]);
  if (buildCode !== 0) {
    process.exitCode = buildCode;
  } else {
    console.log(`\nDemo local de NEX-ART: ${APP_URL}/admin/login`);
    console.log(`Usuario de prueba: ${EMAIL} · Contraseña de prueba: ${PASSWORD}\n`);
    process.exitCode = await runNext(["start", "--hostname", HOST, "--port", String(APP_PORT)]);
  }
} finally {
  backend.close();
}
