-- Orden y siniestro opcionales; Item del voucher también opcional (no todas las ART lo usan).

alter table public.trips
  alter column claim_number drop not null;

alter table public.trips
  drop constraint if exists trips_claim_number_not_blank;

comment on column public.trips.claim_number is 'Nº de siniestro (opcional según la ART).';
comment on column public.trips.order_number is 'Nº de orden (opcional según la ART).';

alter table public.trips
  add column if not exists include_item boolean not null default false;

comment on column public.trips.include_item is 'Si true, estampa Item 1/2/3 en el triplicado. Si false, no completa Item (ART sin ese campo).';
