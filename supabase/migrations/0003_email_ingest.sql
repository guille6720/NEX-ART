-- Paso 5: ingesta de traslados por correo.
-- Ejecutar después de 0001_init.sql y 0002_admin.sql.

alter table public.arts
  add column if not exists inbound_emails text[] not null default '{}'::text[];

comment on column public.arts.inbound_emails is
  'Remitentes o dominios (ej. avisos@art.com o @art.com) que identifican a esta ART en el webhook de email.';

do $$ begin
  create type public.email_intake_status as enum (
    'procesado',
    'revision',
    'ignorado',
    'error'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.email_intakes (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null,
  message_id text,
  from_email text,
  from_name text,
  subject text,
  body_text text,
  body_html text,
  received_at timestamptz,
  status public.email_intake_status not null default 'revision',
  parsed_fields jsonb not null default '{}'::jsonb,
  issues text[] not null default '{}'::text[],
  art_id uuid references public.arts (id) on delete set null,
  trip_id uuid references public.trips (id) on delete set null,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint email_intakes_idempotency_key_unique unique (idempotency_key)
);

comment on table public.email_intakes is
  'Bandeja de correos inbound. Si el parseo es completo se crea un trip; si no, queda en revision.';

create index if not exists email_intakes_status_created_idx
  on public.email_intakes (status, created_at desc);

create index if not exists email_intakes_message_id_idx
  on public.email_intakes (message_id)
  where message_id is not null;

create or replace function public.email_intakes_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists email_intakes_set_updated_at on public.email_intakes;

create trigger email_intakes_set_updated_at
before update on public.email_intakes
for each row
execute function public.email_intakes_set_updated_at();

alter table public.email_intakes enable row level security;

drop policy if exists "authenticated_manage_email_intakes" on public.email_intakes;
create policy "authenticated_manage_email_intakes"
on public.email_intakes
for all
to authenticated
using (true)
with check (true);

revoke all on table public.email_intakes from anon;
grant select, insert, update, delete on table public.email_intakes to authenticated;

comment on column public.trips.canal_ingreso is
  'Origen del alta: web (formulario), excel (planilla) o email (webhook inbound).';
