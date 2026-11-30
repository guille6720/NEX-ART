alter type public.trip_modality add value if not exists 'retorno_propio';
alter type public.trip_modality add value if not exists 'solo_retorno';

-- Compare as text so the new enum values can be declared in this transaction.
alter table public.trips
  drop constraint if exists trips_return_requires_modality,
  add constraint trips_return_requires_modality check (
    (
      trip_modality::text in ('solo_ida', 'retorno_propio', 'solo_retorno')
      and return_at is null
      and nullif(btrim(intermediate_address), '') is null
    )
    or (
      trip_modality = 'ida_retorno'
      and return_at is not null
      and nullif(btrim(intermediate_address), '') is null
    )
    or (
      trip_modality = 'viaje_intermedio'
      and return_at is not null
      and nullif(btrim(intermediate_address), '') is not null
    )
  );

comment on column public.trips.return_at is
  'Hora de retorno de un registro con varios tramos. Un retorno independiente usa scheduled_at.';
