-- Link permanente de la app del chofer (PWA). Con ese token ve y confirma sus viajes asignados.

alter table public.drivers
  add column if not exists access_token text;

update public.drivers
set access_token = substr(replace(gen_random_uuid()::text, '-', ''), 1, 24)
where access_token is null or btrim(access_token) = '';

alter table public.drivers
  alter column access_token set not null;

alter table public.drivers
  drop constraint if exists drivers_access_token_format;

alter table public.drivers
  add constraint drivers_access_token_format check (access_token ~ '^[a-z0-9]{12,32}$');

alter table public.drivers
  drop constraint if exists drivers_access_token_unique;

alter table public.drivers
  add constraint drivers_access_token_unique unique (access_token);

comment on column public.drivers.access_token is
  'Token público del portal /chofer/{token}. El admin lo envía una vez; el chofer instala la PWA.';
