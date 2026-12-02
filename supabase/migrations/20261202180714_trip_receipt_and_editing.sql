alter table public.trips
  add column trip_revision integer not null default 1,
  add column driver_received_at timestamptz;

create function public.revise_trip_on_edit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status in ('pendiente', 'asignado')
    and new.status in ('pendiente', 'asignado')
    and (
      (to_jsonb(new) - array['trip_revision','driver_received_at','status'])
      is distinct from
      (to_jsonb(old) - array['trip_revision','driver_received_at','status'])
    ) then
    new.trip_revision := old.trip_revision + 1;
    new.driver_received_at := null;
  else
    new.trip_revision := old.trip_revision;
    if new.driver_id is distinct from old.driver_id then
      new.driver_received_at := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger revise_trip_on_edit
before update on public.trips
for each row execute function public.revise_trip_on_edit();

revoke all on function public.revise_trip_on_edit() from public, anon, authenticated;

create function public.confirm_driver_trip_receipt(
  driver_access text,
  trip_access text,
  expected_revision integer
)
returns timestamptz
language sql
security invoker
set search_path = ''
as $$
  update public.trips as trip
  set driver_received_at = coalesce(trip.driver_received_at, now())
  from public.drivers as driver
  where driver.id = trip.driver_id
    and driver.company_id = trip.company_id
    and driver.active
    and driver.access_token = driver_access
    and trip.token = trip_access
    and trip.trip_revision = expected_revision
    and trip.status in ('pendiente', 'asignado')
  returning trip.driver_received_at;
$$;

revoke all on function public.confirm_driver_trip_receipt(text, text, integer) from public, anon, authenticated;
grant execute on function public.confirm_driver_trip_receipt(text, text, integer) to service_role;
