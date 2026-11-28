-- Traslados ART — esquema inicial
-- Ejecutar una vez en el SQL Editor de Supabase (rol postgres) o con la CLI:
--   supabase db push
--
-- Zona horaria de negocio: America/Argentina/Buenos_Aires.
-- Las columnas timestamp se guardan como timestamptz (UTC). La app las muestra en hora argentina.
--
-- Coordenadas del PDF: origen abajo a la izquierda, unidad en puntos PDF (1/72 de pulgada),
-- que es el sistema que usa pdf-lib. A4 = 595.28 x 841.89.
-- El JSON por defecto es un punto de partida; cada ART se calibra con su plantilla.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

do $$ begin
  create type public.driver_type as enum ('particular', 'agencia');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.trip_status as enum ('pendiente', 'asignado', 'firmado', 'cancelado');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.signer_relation as enum ('titular', 'familiar_acompanante');
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- arts
-- ---------------------------------------------------------------------------

create table if not exists public.arts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  template_pdf_url text,
  coordinates_config jsonb not null default '{
    "patient_name": {"x": 72, "y": 700, "size": 11, "maxWidth": 250},
    "dni": {"x": 340, "y": 700, "size": 11, "maxWidth": 160},
    "claim_number": {"x": 72, "y": 672, "size": 11, "maxWidth": 200},
    "origin": {"x": 72, "y": 630, "size": 10, "maxWidth": 450},
    "destination": {"x": 72, "y": 600, "size": 10, "maxWidth": 450},
    "date": {"x": 72, "y": 570, "size": 11, "maxWidth": 180},
    "signature_img": {"x": 72, "y": 140, "width": 220, "height": 80},
    "clarification": {"x": 72, "y": 120, "size": 9, "maxWidth": 250},
    "timestamp": {"x": 320, "y": 120, "size": 8, "maxWidth": 220},
    "gps": {"x": 320, "y": 104, "size": 8, "maxWidth": 220}
  }'::jsonb,
  created_at timestamptz not null default now(),
  constraint arts_name_not_blank check (length(btrim(name)) > 0)
);

comment on table public.arts is 'Aseguradoras de riesgos del trabajo y su plantilla de comprobante.';
comment on column public.arts.template_pdf_url is 'Ruta interna en el bucket art-templates, por ejemplo {art_id}/voucher.pdf. Nulo hasta que se sube la plantilla.';
comment on column public.arts.coordinates_config is 'Coordenadas pdf-lib (origen abajo-izquierda). Claves: patient_name, dni, claim_number, origin, destination, date, signature_img, clarification, timestamp, gps.';

-- ---------------------------------------------------------------------------
-- drivers
-- ---------------------------------------------------------------------------

create table if not exists public.drivers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type public.driver_type not null,
  phone text,
  active boolean not null default true,
  constraint drivers_name_not_blank check (length(btrim(name)) > 0)
);

comment on table public.drivers is 'Choferes particulares o agencias de transporte tercerizadas.';

-- ---------------------------------------------------------------------------
-- trips
-- ---------------------------------------------------------------------------

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  token text not null,
  art_id uuid not null references public.arts (id) on delete restrict,
  driver_id uuid references public.drivers (id) on delete set null,
  patient_name text not null,
  patient_dni text not null,
  claim_number text not null,
  origin_address text not null,
  destination_address text not null,
  scheduled_at timestamptz not null,
  status public.trip_status not null default 'pendiente',
  signer_name text,
  signer_dni text,
  signer_relation public.signer_relation,
  signed_at timestamptz,
  gps_coords text,
  signed_pdf_url text,
  created_at timestamptz not null default now(),
  constraint trips_token_format check (token ~ '^[a-z0-9]{8,32}$'),
  constraint trips_token_unique unique (token),
  constraint trips_patient_name_not_blank check (length(btrim(patient_name)) > 0),
  constraint trips_patient_dni_not_blank check (length(btrim(patient_dni)) > 0),
  constraint trips_claim_number_not_blank check (length(btrim(claim_number)) > 0),
  constraint trips_origin_not_blank check (length(btrim(origin_address)) > 0),
  constraint trips_destination_not_blank check (length(btrim(destination_address)) > 0),
  constraint trips_firmado_completo check (
    status <> 'firmado'
    or (
      signed_at is not null
      and signer_name is not null
      and length(btrim(signer_name)) > 0
      and signer_relation is not null
      and signed_pdf_url is not null
      and (
        signer_relation = 'titular'
        or (signer_dni is not null and length(btrim(signer_dni)) > 0)
      )
    )
  )
);

comment on table public.trips is 'Traslados. El token abre /v/{token} sin login. Al firmar, el enlace queda invalidado porque status pasa a firmado.';
comment on column public.trips.token is 'Identificador corto de la URL pública. Lo genera el trigger si viene vacío.';
comment on column public.trips.claim_number is 'Número de siniestro informado por la ART.';
comment on column public.trips.gps_coords is 'Coordenadas opcionales capturadas en el navegador, formato "lat,lng".';
comment on column public.trips.signed_pdf_url is 'Ruta interna en el bucket signed-vouchers.';

create index if not exists trips_art_scheduled_idx
  on public.trips (art_id, scheduled_at desc);

create index if not exists trips_status_idx
  on public.trips (status);

create index if not exists trips_driver_idx
  on public.trips (driver_id);

create index if not exists trips_billing_idx
  on public.trips (art_id, signed_at desc)
  where status = 'firmado';

-- ---------------------------------------------------------------------------
-- Token público
-- ---------------------------------------------------------------------------

create or replace function public.generate_trip_token()
returns text
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  alphabet text := 'abcdefghjkmnpqrstuvwxyz23456789';
  bytes bytea;
  token text := '';
  i int;
  idx int;
begin
  bytes := gen_random_bytes(10);
  for i in 0..9 loop
    idx := (get_byte(bytes, i) % length(alphabet)) + 1;
    token := token || substr(alphabet, idx, 1);
  end loop;
  return token;
end;
$$;

create or replace function public.trips_set_token()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
declare
  candidate text;
  attempts int := 0;
begin
  if new.token is null or length(btrim(new.token)) = 0 then
    loop
      candidate := public.generate_trip_token();
      exit when not exists (select 1 from public.trips where token = candidate);
      attempts := attempts + 1;
      if attempts > 8 then
        raise exception 'No se pudo generar un token unico para el traslado';
      end if;
    end loop;
    new.token := candidate;
  else
    new.token := lower(btrim(new.token));
  end if;
  return new;
end;
$$;

drop trigger if exists trips_set_token_before_insert on public.trips;

create trigger trips_set_token_before_insert
before insert on public.trips
for each row
execute function public.trips_set_token();

revoke all on function public.generate_trip_token() from public, anon, authenticated;
revoke all on function public.trips_set_token() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Acceso
-- Cualquier usuario autenticado de este proyecto es administrador.
-- En Authentication hay que desactivar el registro público e invitar solo al equipo.
-- El anon key no puede leer ni escribir estas tablas.
-- La firma pública se hace en el servidor con la service role key.
-- ---------------------------------------------------------------------------

alter table public.arts enable row level security;
alter table public.drivers enable row level security;
alter table public.trips enable row level security;

drop policy if exists "authenticated_manage_arts" on public.arts;
create policy "authenticated_manage_arts"
on public.arts
for all
to authenticated
using (true)
with check (true);

drop policy if exists "authenticated_manage_drivers" on public.drivers;
create policy "authenticated_manage_drivers"
on public.drivers
for all
to authenticated
using (true)
with check (true);

drop policy if exists "authenticated_manage_trips" on public.trips;
create policy "authenticated_manage_trips"
on public.trips
for all
to authenticated
using (true)
with check (true);

revoke all on table public.arts from anon;
revoke all on table public.drivers from anon;
revoke all on table public.trips from anon;

grant select, insert, update, delete on table public.arts to authenticated;
grant select, insert, update, delete on table public.drivers to authenticated;
grant select, insert, update, delete on table public.trips to authenticated;

-- ---------------------------------------------------------------------------
-- Storage
-- art-templates:     PDF base de cada ART. Lo sube un administrador autenticado.
-- signed-vouchers:   PDF final firmado. Solo lo escribe el servidor (service role).
--                    Los administradores pueden leerlo para la facturación.
--
-- Rutas:
--   art-templates/{art_id}/voucher.pdf
--   signed-vouchers/{art_id}/{yyyy}/{mm}/{trip_id}.pdf
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('art-templates', 'art-templates', false, 10485760, array['application/pdf']::text[]),
  ('signed-vouchers', 'signed-vouchers', false, 20971520, array['application/pdf']::text[])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "authenticated_manage_art_templates" on storage.objects;
create policy "authenticated_manage_art_templates"
on storage.objects
for all
to authenticated
using (bucket_id = 'art-templates')
with check (bucket_id = 'art-templates');

drop policy if exists "authenticated_read_signed_vouchers" on storage.objects;
create policy "authenticated_read_signed_vouchers"
on storage.objects
for select
to authenticated
using (bucket_id = 'signed-vouchers');
