import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { ANON_KEY, API_PORT, COMPANY_ID, EMAIL, HOST, PASSWORD, SERVICE_KEY } from "./config.mjs";
import { makeTables, makeTemplate, makeWorkbook, TEMPLATE_PATH } from "./fixtures.mjs";

const USER = {
  id: "00000000-0000-4000-8000-000000000003",
  aud: "authenticated", role: "authenticated", email: EMAIL,
  app_metadata: { provider: "email" }, user_metadata: {},
};
const binaryTypes = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
const queryParameters = new Set(["select", "columns", "order", "limit", "offset", "or"]);

function json(response, status, value, headers = {}) {
  response.writeHead(status, { "content-type": "application/json", ...headers });
  response.end(value === undefined ? undefined : JSON.stringify(value));
}

function binary(response, bytes, type, headers = {}) {
  response.writeHead(200, { "content-type": type, "content-length": bytes.length, ...headers });
  response.end(bytes);
}

async function body(request, maxBytes = 12 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > maxBytes) throw new Error("La solicitud supera el máximo de la demo.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function newRow(table, values) {
  const now = new Date().toISOString();
  const defaults = {
    arts: { cuit: null, inbound_emails: [], template_pdf_url: null, coordinates_config: null },
    drivers: { phone: null, active: true, access_token: randomBytes(12).toString("hex") },
    trips: {
      token: randomBytes(12).toString("hex"), status: "pendiente", canal_ingreso: "web",
      patient_phone: null, order_number: null, return_order_number: null, claim_number: null, include_item: false,
      trip_modality: "solo_ida", intermediate_address: null, return_at: null,
      driver_id: null, signer_name: null, signer_dni: null, signer_relation: null,
      signed_at: null, signed_pdf_url: null, gps_coords: null,
      trip_revision: 1, driver_received_at: null,
    },
    email_intakes: { issues: [], updated_at: now },
  };
  return { id: randomUUID(), company_id: COMPANY_ID, created_at: now, ...defaults[table], ...values };
}

// Implement the small subset of PostgREST queries used by this app.
function applyFilter(actual, expression) {
  const dot = expression.indexOf(".");
  const operator = expression.slice(0, dot);
  const value = expression.slice(dot + 1);
  switch (operator) {
    case "eq": return String(actual) === value;
    case "neq": return actual != null && String(actual) !== value;
    case "is": return value === "null" && actual == null;
    case "in": return value.slice(1, -1).split(",").includes(String(actual));
    case "gte": return actual != null && String(actual) >= value;
    case "lte": return actual != null && String(actual) <= value;
    case "not": return value === "is.null" && actual != null;
    case "ilike": return String(actual ?? "").toLowerCase().includes(value.replace(/^%|%$/g, "").toLowerCase());
    default: throw new Error(`Filtro fuera del alcance de la demo: ${operator}`);
  }
}

function queryRows(allRows, parameters) {
  const conditions = [...parameters].filter(([key]) => !queryParameters.has(key));
  const alternatives = (parameters.get("or") ?? "").slice(1, -1).split(",").filter(Boolean);
  const matches = allRows.filter((row) =>
    conditions.every(([field, value]) => applyFilter(row[field], value)) &&
    (!alternatives.length || alternatives.some((condition) => {
      const dot = condition.indexOf(".");
      return applyFilter(row[condition.slice(0, dot)], condition.slice(dot + 1));
    })),
  );
  for (const ordering of (parameters.get("order") ?? "").split(",").filter(Boolean).reverse()) {
    const [field, direction] = ordering.split(".");
    matches.sort((a, b) => String(a[field] ?? "").localeCompare(String(b[field] ?? "")) * (direction === "desc" ? -1 : 1));
  }
  return matches;
}

function projectRows(rows, select, tables) {
  if (!select) return rows;
  const artSelection = /(?:^|,)arts\(([^)]+)\)/.exec(select);
  const fields = (artSelection ? select.replace(artSelection[0], "") : select).split(",").filter(Boolean);
  return rows.map((row) => {
    const projected = fields.includes("*")
      ? { ...row }
      : Object.fromEntries(fields.map((field) => [field, row[field]]));
    if (artSelection) {
      const art = tables.arts.find((item) => item.id === row.art_id);
      projected.arts = art ? projectRows([art], artSelection[1], tables)[0] : null;
    }
    return projected;
  });
}

async function rest(request, response, url, table, tables) {
  const { method, headers } = request;
  const params = url.searchParams;
  const select = params.get("select");
  const stored = tables[table];
  let result = queryRows(stored, params);
  const total = result.length;
  const offset = Number(params.get("offset") ?? 0);
  const limit = Number(params.get("limit") ?? total);

  if (method === "POST") {
    const values = JSON.parse(await body(request));
    result = (Array.isArray(values) ? values : [values]).map((value) => newRow(table, value));
    stored.push(...result);
  } else if (method === "PATCH") {
    const changes = JSON.parse(await body(request));
    result = queryRows(stored, params);
    for (const row of result) {
      const open = ["pendiente", "asignado"];
      const tripChanged = table === "trips" && open.includes(row.status) &&
        open.includes(changes.status ?? row.status) &&
        Object.entries(changes).some(([field, value]) =>
          !["status", "trip_revision", "driver_received_at"].includes(field) &&
          JSON.stringify(value) !== JSON.stringify(row[field]),
        );
      Object.assign(row, changes);
      if (tripChanged) {
        row.trip_revision += 1;
        row.driver_received_at = null;
      }
    }
  } else if (method === "DELETE") {
    tables[table] = stored.filter((row) => !result.includes(row));
  } else if (method === "GET" || method === "HEAD") {
    result = result.slice(offset, offset + limit);
  } else {
    return json(response, 405, { message: "Método fuera del alcance de la demo." });
  }

  if (!select && ["PATCH", "POST", "DELETE"].includes(method)) return json(response, 204);
  const rows = projectRows(result, select, tables);
  if (headers.accept?.includes("application/vnd.pgrst.object+json")) {
    if (rows.length !== 1) return json(response, 406, { code: "PGRST116", message: "Se esperaba una fila." });
    return json(response, method === "POST" ? 201 : 200, rows[0]);
  }
  const range = rows.length ? `${offset}-${offset + rows.length - 1}` : "*";
  return json(response, method === "POST" ? 201 : 200, method === "HEAD" ? undefined : rows, {
    "content-range": `${range}/${total}`,
  });
}

export async function startBackend(template, password = PASSWORD, { seedPhoneTrip = false } = {}) {
  const signingKey = randomBytes(32);
  const accessToken = randomBytes(32).toString("hex");
  const refreshToken = randomBytes(32).toString("hex");
  const tables = makeTables({ seedPhoneTrip });
  const objects = new Map([[`art-templates/${TEMPLATE_PATH}`, template ?? await makeTemplate()]]);
  const sign = (path, expires) => createHmac("sha256", signingKey).update(`${path}:${expires}`).digest("hex");
  const session = () => ({
    access_token: accessToken, refresh_token: refreshToken, token_type: "bearer",
    expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: USER,
  });

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, `http://${HOST}:${API_PORT}`);
      const { pathname } = url;
      const { method, headers } = request;
      const authorized = headers.authorization === `Bearer ${accessToken}` ||
        headers.authorization === `Bearer ${SERVICE_KEY}`;

      if (pathname === "/traslados-demo.xlsx" && method === "GET") {
        return binary(response, makeWorkbook(), binaryTypes.xlsx, {
          "content-disposition": 'attachment; filename="traslados-demo.xlsx"',
        });
      }
      if (pathname === "/auth/v1/token" && method === "POST" && headers.apikey === ANON_KEY) {
        const credentials = JSON.parse(await body(request, 4096));
        const grant = url.searchParams.get("grant_type");
        if ((grant === "password" && credentials.email === EMAIL && credentials.password === password) ||
            (grant === "refresh_token" && credentials.refresh_token === refreshToken)) {
          return json(response, 200, session());
        }
        return json(response, 400, { code: "invalid_credentials", message: "Credenciales de demo incorrectas." });
      }
      if (pathname === "/auth/v1/user" && method === "GET" && headers.authorization === `Bearer ${accessToken}`) {
        return json(response, 200, USER);
      }
      if (pathname === "/auth/v1/logout" && method === "POST" && authorized) {
        return json(response, 204);
      }

      if (method === "POST" && headers.authorization === `Bearer ${accessToken}`) {
        if (pathname === "/rest/v1/rpc/current_company_id" || pathname === "/rest/v1/rpc/claim_company_invitation") {
          return json(response, 200, COMPANY_ID);
        }
        if (pathname === "/rest/v1/rpc/current_company_name") {
          return json(response, 200, "NEX-ART Demo");
        }
      }

      if (method === "POST" && pathname === "/rest/v1/rpc/confirm_driver_trip_receipt" &&
          headers.authorization === `Bearer ${SERVICE_KEY}`) {
        const { driver_access, trip_access, expected_revision } = JSON.parse(await body(request, 4096));
        const driver = tables.drivers.find((row) => row.active && row.access_token === driver_access);
        const trip = tables.trips.find((row) => driver && row.company_id === driver.company_id &&
          row.driver_id === driver.id && row.token === trip_access && row.trip_revision === expected_revision &&
          ["pendiente", "asignado"].includes(row.status));
        if (!trip) return json(response, 200, null);
        trip.driver_received_at ??= new Date().toISOString();
        return json(response, 200, trip.driver_received_at);
      }

      const storage = /^\/storage\/v1\/object\/(?:(sign|authenticated)\/)?(art-templates|signed-vouchers)(?:\/(.*))?$/.exec(pathname);
      if (storage) {
        const [, operation, bucket, path] = storage;
        const key = `${bucket}/${decodeURIComponent(path ?? "")}`;
        const bytes = objects.get(key);
        if (operation === "sign" && method === "GET") {
          const expires = Number(url.searchParams.get("expires"));
          const proof = url.searchParams.get("token") ?? "";
          const valid = /^[a-f0-9]{64}$/.test(proof) && expires > Date.now() &&
            timingSafeEqual(Buffer.from(proof), Buffer.from(sign(key, expires)));
          if (valid && bytes) return binary(response, bytes, binaryTypes.pdf);
          return json(response, 404, { message: "Comprobante no disponible." });
        }
        if (!authorized) return json(response, 401, { message: "Sesión de demo requerida." });
        if (operation === "sign" && method === "POST" && bytes) {
          const { expiresIn } = JSON.parse(await body(request, 4096));
          const expires = Date.now() + expiresIn * 1000;
          return json(response, 200, { signedURL: `/object/sign/${bucket}/${path}?expires=${expires}&token=${sign(key, expires)}` });
        }
        if (method === "GET" && bytes) return binary(response, bytes, binaryTypes.pdf);
        if (!operation && path && (method === "POST" || method === "PUT")) {
          const contents = await body(request);
          if (objects.has(key) && headers["x-upsert"] !== "true" && method !== "PUT") {
            return json(response, 409, { message: "El archivo ya existe." });
          }
          objects.set(key, contents);
          return json(response, 200, { Key: key, Id: randomUUID() });
        }
        if (!operation && !path && method === "DELETE") {
          const { prefixes } = JSON.parse(await body(request));
          for (const prefix of prefixes) objects.delete(`${bucket}/${prefix}`);
          return json(response, 200, []);
        }
        return json(response, 404, { message: "Archivo de demo no encontrado." });
      }

      const table = /^\/rest\/v1\/(arts|drivers|trips|email_intakes)$/.exec(pathname)?.[1];
      if (table && authorized) return await rest(request, response, url, table, tables);
      return json(response, 401, { message: "Ruta o sesión de demo no válida." });
    } catch (error) {
      console.error(error);
      if (!response.headersSent) json(response, 500, { message: "Error en el servicio de demo." });
      else response.end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(API_PORT, HOST, resolve);
  });
  return server;
}
