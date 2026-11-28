-- Paso 2: datos del panel de administración.
-- Ejecutar después de 0001_init.sql.

alter table public.arts
  add column if not exists cuit text;

do $$ begin
  alter table public.arts
    add constraint arts_cuit_format check (cuit is null or cuit ~ '^\d{11}$');
exception
  when duplicate_object then null;
end $$;

comment on column public.arts.cuit is 'CUIT de 11 dígitos, sin guiones. Nulo si todavía no se cargó.';

do $$ begin
  create type public.canal_ingreso as enum ('web', 'excel', 'email');
exception
  when duplicate_object then null;
end $$;

alter table public.trips
  add column if not exists canal_ingreso public.canal_ingreso not null default 'web';

comment on column public.trips.canal_ingreso is 'Origen del alta: web (formulario), excel (planilla) o email (reservado para el parser).';

grant usage on type public.canal_ingreso to authenticated;
