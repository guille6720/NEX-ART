import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import XLSX from "xlsx";
import {
  ART_ID,
  COMPANY_ID,
  DRIVER_ACCESS_TOKEN,
  DRIVER_ID,
  INBOUND_SENDER,
  PHONE_TRIP_ID,
  PHONE_TRIP_TOKEN,
  demoDate,
} from "./config.mjs";

export const TEMPLATE_PATH = `${ART_ID}/voucher.pdf`;

export function makeTables({ seedPhoneTrip = false } = {}) {
  const now = new Date().toISOString();
  const scheduledAt = `${demoDate()}T13:30:00.000Z`;
  return {
    arts: [{
      id: ART_ID, company_id: COMPANY_ID, name: "ART de Ejemplo", template_pdf_url: TEMPLATE_PATH,
      inbound_emails: [INBOUND_SENDER], cuit: null, coordinates_config: null, created_at: now,
    }],
    drivers: [{
      id: DRIVER_ID,
      company_id: COMPANY_ID,
      name: "Chofer de Ejemplo",
      phone: null,
      type: "particular",
      active: true,
      access_token: DRIVER_ACCESS_TOKEN,
    }],
    trips: seedPhoneTrip
      ? [{
          id: PHONE_TRIP_ID,
          company_id: COMPANY_ID,
          created_at: now,
          token: PHONE_TRIP_TOKEN,
          status: "asignado",
          canal_ingreso: "web",
          art_id: ART_ID,
          driver_id: DRIVER_ID,
          patient_name: "Paciente Celular Demo",
          patient_dni: "00000099",
          patient_phone: "11 5555-0199",
          claim_number: "DEMO-PHONE-01",
          order_number: "ORD-PHONE-01",
          include_item: true,
          trip_modality: "retorno_propio",
          origin_address: "Av. Demo 100, CABA",
          destination_address: "Hospital de Ejemplo, CABA",
          intermediate_address: null,
          scheduled_at: scheduledAt,
          return_at: null,
          signer_name: null,
          signer_dni: null,
          signer_relation: null,
          signed_at: null,
          signed_pdf_url: null,
          gps_coords: null,
          trip_revision: 1,
          driver_received_at: null,
        }]
      : [],
    email_intakes: [],
  };
}

export async function makeTemplate() {
  const pdf = await PDFDocument.create();
  const plain = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([595.28, 841.89]);
  const labels = [
    ["Hora", 372, 731], ["Siniestro", 42, 712], ["Fecha", 372, 712],
    ["Paciente", 42, 693], ["DNI", 372, 693], ["Origen", 42, 674],
    ["Destino", 42, 655], ["Firma", 42, 626], ["Aclaración", 305, 626],
    ["Registro", 42, 603],
  ];
  for (const [index, offset] of [0, -280, -561].entries()) {
    page.drawRectangle({
      x: 30, y: 581 + offset, width: 535, height: 235, borderWidth: 1,
      color: rgb(1, 1, 1), borderColor: rgb(0.3, 0.3, 0.3),
    });
    page.drawText("NEX-ART · COMPROBANTE DE TRASLADO", { x: 42, y: 787 + offset, size: 15, font: bold });
    page.drawText(`DEMO · DATOS FICTICIOS · Ejemplar ${index + 1} de 3`, {
      x: 42, y: 766 + offset, size: 10, font: plain,
    });
    for (const [label, x, y] of labels) {
      page.drawText(label, { x, y: y + offset, size: 9, font: bold });
    }
  }
  return Buffer.from(await pdf.save());
}

export function makeWorkbook() {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    ["Paciente", "DNI", "Siniestro", "Origen", "Destino", "Fecha y hora"],
    ["Paciente Excel Demo", "00000002", "DEMO-EXCEL-01", "Domicilio ficticio", "Centro de ejemplo", `${demoDate()} 10:30`],
  ]);
  XLSX.utils.book_append_sheet(workbook, sheet, "Traslados");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}
