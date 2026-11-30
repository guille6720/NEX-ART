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

## Requisitos

- Node.js 20 o superior
- Un proyecto de Supabase

## Variables de entorno

```bash
cp .env.example .env.local
```

Completá la URL, la anon key y la service role key desde **Project Settings → API** en Supabase. `NEXT_PUBLIC_APP_URL` es el dominio que se copia en el mensaje de WhatsApp.

## Base de datos y storage

1. Abrí el **SQL Editor** del proyecto de Supabase.
2. Ejecutá en orden los archivos de `supabase/migrations/`.
3. El script crea las tablas `arts`, `drivers` y `trips`, el trigger del token, las políticas de acceso y dos buckets privados:
   - `art-templates` — PDF base de cada ART
   - `signed-vouchers` — comprobantes ya firmados
4. En **Authentication → Sign In / Providers**, desactivá el registro público.
5. En **Authentication → Users**, creá el usuario administrador.

Cualquier usuario autenticado de este proyecto puede administrar los datos. La firma pública no usa login: el servidor lee y escribe con la service role key.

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
