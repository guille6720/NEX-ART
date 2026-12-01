export const HOST = "127.0.0.1";
export const APP_PORT = 4327;
export const API_PORT = 4328;
export const APP_URL = `http://${HOST}:${APP_PORT}`;
export const API_URL = `http://${HOST}:${API_PORT}`;

// All of these values are test fixtures scoped to the loopback-only demo.
export const EMAIL = "demo@nex-art.example";
export const PASSWORD = "NexArt-Demo-2026";
export const ANON_KEY = "nex-art-local-demo-anon";
export const SERVICE_KEY = "nex-art-local-demo-service";
export const WEBHOOK_SECRET = "nex-art-local-demo-webhook";
export const INBOUND_SENDER = "traslados@art-ejemplo.example";
export const COMPANY_ID = "00000000-0000-4000-8000-000000000001";
export const ART_ID = "00000000-0000-4000-8000-000000000001";
export const DRIVER_ID = "00000000-0000-4000-8000-000000000002";
/** Token fijo de la app del chofer demo (12–32 chars [a-z0-9]). */
export const DRIVER_ACCESS_TOKEN = "demochauffeur01";
export const PHONE_TRIP_ID = "00000000-0000-4000-8000-000000000010";
/** Token fijo del traslado de prueba para celular (8–32 chars [a-z0-9]). */
export const PHONE_TRIP_TOKEN = "demophone01";

export function demoDate() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts();
  const part = (name) => parts.find(({ type }) => type === name).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
