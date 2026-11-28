-- Índices para listados del panel con miles de traslados/mes.

create index if not exists trips_canal_ingreso_idx
  on public.trips (canal_ingreso);

create index if not exists trips_scheduled_at_idx
  on public.trips (scheduled_at desc);

create index if not exists trips_claim_number_idx
  on public.trips (claim_number);

create index if not exists trips_patient_dni_idx
  on public.trips (patient_dni);

create index if not exists trips_status_scheduled_idx
  on public.trips (status, scheduled_at desc);
