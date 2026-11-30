# NEX-ART

Sistema de comprobantes de traslado médico con firma del paciente.

## Demo local con datos ficticios

```bash
npm ci
npm run demo
```

Entrá al [panel de prueba](http://127.0.0.1:4327/admin/login) con `demo@nex-art.example` y `NexArt-Demo-2026`. La demo usa un servicio simulado de base de datos, sesión y archivos en tu computadora. Los datos nuevos se reinician al cerrar y volver a iniciar la demo.

1. En **Cargar traslados**, elegí **ART de Ejemplo** y **Chofer de Ejemplo**. Cargá por ejemplo `Paciente Demo`, DNI `00000001`, siniestro `DEMO-001`, un origen y destino inventados y una fecha y hora.
2. Pulsá **Crear traslado** y **Abrir firma**. Dibujá una firma de prueba y pulsá **Confirmar y finalizar viaje**. Abrí el PDF desde la pantalla de confirmación.
3. Volvé al panel y entrá en **Facturación**. Elegí el mes o un rango que incluya la fecha en que firmaste. **Descargar ZIP** incluye el PDF y `resumen.csv`.

En **Tipo de viaje**, **Ida y regreso por sus medios** genera un enlace para la ida y deja vacía la hora de retorno. **Ida y retorno con firmas separadas** genera dos enlaces y permite firmar cada tramo por su cuenta. **Solo retorno** sirve para cargar el regreso como traslado individual.

También podés cargar la [planilla de ejemplo](http://127.0.0.1:4328/traslados-demo.xlsx) desde la pestaña **Excel**. Para simular la recepción de correo, ejecutá `npm run demo:email` en otra terminal y abrí **Bandeja de email**. Con `npm run demo:email -- --revision` llega un correo incompleto para corregir en el panel.

Si querés iniciar la demo con otro PDF base, usá `npm run demo -- --voucher "ruta/al/voucher.pdf"`. Usá una plantilla vacía con la misma disposición del voucher de tres ejemplares.

## Demo en el celular (ngrok)

Necesitás [ngrok](https://ngrok.com/) autenticado en la máquina (`ngrok config add-authtoken …`).

```bash
npm run demo:phone
```

El script abre un túnel HTTPS, compila la demo y deja un traslado de prueba listo. En la consola vas a ver:

- el login del panel (`demo@nex-art.example` + la contraseña generada)
- el enlace `/v/demophone01` para abrir en el celular
- un link de WhatsApp con ese mismo enlace

En el plan gratuito de ngrok a veces aparece un aviso intermedio: tocá **Visit Site**. Los datos son ficticios y se borran al cerrar la demo.

## Producción (admin + app del chofer)

Proyecto Supabase: **NEX-ART** (`fkhoquyamkqmxivyltzv`). Hosting: [nex-art-demo.vercel.app](https://nex-art-demo.vercel.app).

### 1. Base de datos

Las migraciones `0001`–`0012` se aplican con:

```bash
npx supabase link --project-ref fkhoquyamkqmxivyltzv
npx supabase db push --remote --yes
```

En el dashboard de Supabase:

1. **Authentication → Providers**: desactivá el registro público.
2. **Authentication → Users**: creá tu usuario administrador (email + contraseña).
3. Confirmá que existen los buckets privados `art-templates` y `signed-vouchers` (los crea `0001_init.sql`).

### 2. Variables en Vercel

En el proyecto `nex-art-demo` (Production / Preview / Development):

| Variable | Origen |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://fkhoquyamkqmxivyltzv.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API → `anon` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API → `service_role` |
| `NEXT_PUBLIC_APP_URL` | `https://nex-art-demo.vercel.app` |
| `EMAIL_WEBHOOK_SECRET` | secreto largo al azar (webhook de email) |

Atajo local (sin imprimir secretos):

```bash
node scripts/prod-set-vercel-env.mjs
```

### 3. Deploy

```bash
npx vercel --prod
```

### 4. Primer uso

1. Entrá a `/admin/login` con el usuario que creaste.
2. En **ARTs**, creá cada aseguradora y subí el PDF plantilla del voucher.
3. En **Choferes**, creá el chofer y enviále el **link de la app** (WhatsApp / copiar).
4. En el celular: abrir el link → Agregar a pantalla de inicio.
5. En **Cargar traslados**, asigná ART + chofer. El viaje aparece en la app del chofer.
6. Al firmar, el viaje queda **Firmado** y el voucher PDF se ve en el panel / facturación.

## Requisitos

- Node.js 20 o superior
- Proyecto Supabase NEX-ART
- Cuenta Vercel (proyecto `nex-art-demo`)

## Variables de entorno (local)

```bash
cp .env.example .env.local
```

Completá la URL, la anon key y la service role key desde **Project Settings → API** en Supabase. `NEXT_PUBLIC_APP_URL` es el dominio que se copia en WhatsApp y en el link de la app del chofer.

## Desarrollo

```bash
npm install
npm run dev
```

La app queda en [http://localhost:3000](http://localhost:3000).

## Firma pública

Cada traslado tiene un enlace `/v/{token}` sin login. Al confirmar:

1. Se descarga la plantilla de `art-templates`.
2. `pdf-lib` estampa datos, firma y GPS opcional según `coordinates_config`.
3. El PDF queda en `signed-vouchers/{art_id}/{año}/{mes}/{trip_id}.pdf`.
4. El viaje pasa a `firmado` y el enlace no acepta otra firma.

## Facturación

En `/admin/billing` se filtran los viajes `firmado` por fecha de firma y ART. El botón descarga un ZIP con:

- una carpeta por ART y los PDF renombrados
- `resumen.csv` para conciliar
- avisos si faltan archivos en Storage o se alcanza el tope de exportación

## Email inbound

`POST /api/webhooks/email` recibe correos normalizados desde Resend Inbound, Make, n8n u otro conector.

Header obligatorio:

```http
x-webhook-secret: <EMAIL_WEBHOOK_SECRET>
```

Payload mínimo:

```json
{
  "message_id": "<opcional, mejora la idempotencia>",
  "from": "avisos@art.com",
  "subject": "Traslado siniestro 123",
  "text": "Paciente: ...\nDNI: ...\nSiniestro: ...\nOrigen: ...\nDestino: ...\nFecha: 27/11/2026 10:30"
}
```

Si el parseo es completo se crea un `trip` con `canal_ingreso = email`. Si falta la ART o algún dato obligatorio, queda en `/admin/email` para revisión.
