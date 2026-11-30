-- El DNI del paciente puede cargarse después, desde el enlace del chofer.

alter table public.trips
  alter column patient_dni drop not null;

alter table public.trips
  drop constraint if exists trips_patient_dni_not_blank;

comment on column public.trips.patient_dni is 'DNI/CUIL del paciente. Opcional al crear; se puede completar o corregir al firmar.';
