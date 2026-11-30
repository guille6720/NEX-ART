-- Nº de orden del retorno cuando la ART usa uno distinto al de la ida.
-- La firma ida+retorno en el mismo enlace usa modality = ida_retorno (dos pads en /v).

alter table public.trips
  add column if not exists return_order_number text;

alter table public.trips
  drop constraint if exists trips_return_order_number_not_blank;

alter table public.trips
  add constraint trips_return_order_number_not_blank check (
    return_order_number is null or length(btrim(return_order_number)) > 0
  );

comment on column public.trips.return_order_number is
  'Nº de Orden del tramo retorno cuando difiere del de la ida. Null = reutilizar order_number.';
