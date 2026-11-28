import { randomUUID } from "node:crypto";
import { APP_URL, INBOUND_SENDER, WEBHOOK_SECRET, demoDate } from "./config.mjs";

const id = randomUUID();
const text = [
  "Paciente: Paciente Correo Demo",
  "DNI: 00000003",
  `Siniestro: DEMO-MAIL-${id.slice(0, 8)}`,
  "Origen: Domicilio ficticio",
  "Destino: Centro de ejemplo",
  `Fecha: ${demoDate()} 10:30`,
];
if (process.argv.includes("--revision")) text.splice(4, 1);

const response = await fetch(`${APP_URL}/api/webhooks/email`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-webhook-secret": WEBHOOK_SECRET },
  body: JSON.stringify({ message_id: id, from: INBOUND_SENDER, subject: "Traslado de prueba", text: text.join("\n") }),
});
if (!response.ok) {
  console.error(`El correo de demo devolvió HTTP ${response.status}.`);
  process.exitCode = 1;
} else {
  const result = await response.json();
  console.log(`Estado: ${result.status}. Revisá ${APP_URL}/admin/email`);
}
