-- The insert trigger invokes this helper as the user inserting the trip.
grant execute on function public.generate_trip_token() to authenticated;
