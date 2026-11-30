-- N° de orden, modalidad de viaje (cuántos vouchers se estampan) y datos de retorno/intermedio.

do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'trip_modality' and n.nspname = 'public'
  ) then
    create type public.trip_modality as enum (
      'solo_ida',
      'ida_retorno',
      'viaje_intermedio'
    );
  end if;
end $$;

alter table public.trips
  add column if not exists order_number text,
  add column if not exists trip_modality public.trip_modality not null default 'solo_ida',
  add column if not exists return_at timestamptz,
  add column if not exists intermediate_address text;

comment on column public.trips.order_number is 'N° de orden del comprobante de traslado.';
comment on column public.trips.trip_modality is 'solo_ida=1 voucher; ida_retorno=2; viaje_intermedio=3 (ida + tramo + retorno).';
comment on column public.trips.return_at is 'Fecha/hora de retorno (ida_retorno o viaje_intermedio).';
comment on column public.trips.intermediate_address is 'Parada intermedia cuando trip_modality = viaje_intermedio.';

alter table public.trips
  drop constraint if exists trips_return_requires_modality;

alter table public.trips
  add constraint trips_return_requires_modality check (
    (
      trip_modality = 'solo_ida'
      and return_at is null
      and (intermediate_address is null or length(btrim(intermediate_address)) = 0)
    )
    or (
      trip_modality = 'ida_retorno'
      and return_at is not null
      and (intermediate_address is null or length(btrim(intermediate_address)) = 0)
    )
    or (
      trip_modality = 'viaje_intermedio'
      and return_at is not null
      and intermediate_address is not null
      and length(btrim(intermediate_address)) > 0
    )
  );
