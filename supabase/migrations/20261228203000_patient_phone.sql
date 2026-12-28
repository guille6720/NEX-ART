-- Teléfono del paciente para que el chofer coordine el horario. No se imprime en el voucher.
-- La base NEX-ART ya tenía esta columna sin migración: ahí este archivo no cambia nada.

alter table public.trips
  add column if not exists patient_phone text
  check (patient_phone is null or char_length(btrim(patient_phone)) between 6 and 40);
