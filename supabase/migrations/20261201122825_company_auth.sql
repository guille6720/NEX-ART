-- Preserve existing records under one company. Existing logins are assigned
-- explicitly during rollout; signing in alone never grants access.
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120)
);

create table public.company_admins (
  email text primary key check (email = lower(btrim(email))),
  company_id uuid not null references public.companies (id),
  user_id uuid unique references auth.users (id) on delete cascade,
  expires_at timestamptz
);

alter table public.companies enable row level security;
alter table public.company_admins enable row level security;
revoke all on public.companies, public.company_admins from public, anon, authenticated;

insert into public.companies (id, name)
values ('00000000-0000-4000-8000-000000000001', 'OpusOrg');

create function public.current_company_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select company_id from public.company_admins where user_id = (select auth.uid());
$$;

create function public.current_company_name()
returns text
language sql stable security definer set search_path = ''
as $$
  select name from public.companies where id = (select public.current_company_id());
$$;

create function public.claim_company_invitation()
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  active_company uuid := public.current_company_id();
  account_id uuid := auth.uid();
begin
  if active_company is not null then
    return active_company;
  end if;

  update public.company_admins as admins
  set user_id = account_id, expires_at = null
  from auth.users as account
  where account.id = account_id
    and account.email_confirmed_at is not null
    and not account.is_anonymous
    and lower(account.email) = admins.email
    and admins.user_id is null
    and admins.expires_at > now()
  returning admins.company_id into active_company;

  return coalesce(active_company, public.current_company_id());
end;
$$;

-- Only the server can provision an invitation. Serialize retries by email and
-- reject attempts to assign an existing admin to a second company.
create function public.prepare_company_invitation(company_name text, admin_email text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  invite public.company_admins%rowtype;
  new_company uuid;
  confirmed_account boolean;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(admin_email, 0));
  select * into invite from public.company_admins where email = admin_email for update;

  if exists (
    select 1 from public.company_admins as admins
    join auth.users as account on account.id = admins.user_id
    where lower(account.email) = admin_email
  ) or invite.user_id is not null then
    raise exception 'El correo ya tiene acceso a una empresa' using errcode = '23505';
  end if;

  if invite.company_id is not null then
    if not exists (
      select 1 from public.companies where id = invite.company_id and name = company_name
    ) then
      raise exception 'El correo ya tiene una invitación para otra empresa' using errcode = '23505';
    end if;
    update public.company_admins set expires_at = now() + interval '7 days'
    where email = admin_email;
  else
    insert into public.companies (name) values (company_name) returning id into new_company;
    insert into public.company_admins (email, company_id, expires_at)
    values (admin_email, new_company, now() + interval '7 days');
  end if;

  select exists (
    select 1 from auth.users where lower(email) = admin_email and email_confirmed_at is not null
  ) into confirmed_account;
  return confirmed_account;
end;
$$;

revoke all on function public.current_company_id(), public.current_company_name(),
  public.claim_company_invitation(), public.prepare_company_invitation(text, text)
  from public, anon, authenticated;
grant execute on function public.current_company_id(), public.current_company_name(),
  public.claim_company_invitation() to authenticated;
grant execute on function public.prepare_company_invitation(text, text) to service_role;

-- Existing rows receive the legacy company. Future inserts derive their tenant
-- from the authenticated user unless a trusted service specifies it explicitly.
do $$
declare
  resource text;
begin
  foreach resource in array array['arts', 'drivers', 'trips', 'email_intakes']
  loop
    execute format(
      'alter table public.%I add column company_id uuid not null default %L references public.companies (id)',
      resource, '00000000-0000-4000-8000-000000000001'
    );
    execute format('alter table public.%I alter column company_id set default public.current_company_id()', resource);
    execute format('create index on public.%I (company_id)', resource);
    execute format('drop policy %I on public.%I', 'authenticated_manage_' || resource, resource);
    execute format(
      'create policy company_data on public.%I for all to authenticated
       using (company_id = (select public.current_company_id()))
       with check (company_id = (select public.current_company_id()))',
      resource
    );
  end loop;
end;
$$;

-- Replace the original FKs so PostgREST keeps a single relationship per pair.
alter table public.arts add unique (company_id, id);
alter table public.drivers add unique (company_id, id);
alter table public.trips add unique (company_id, id),
  drop constraint trips_art_id_fkey,
  drop constraint trips_driver_id_fkey,
  add constraint trips_art_id_fkey foreign key (company_id, art_id)
    references public.arts (company_id, id) on delete restrict,
  add constraint trips_driver_id_fkey foreign key (company_id, driver_id)
    references public.drivers (company_id, id) on delete set null (driver_id);

alter table public.email_intakes
  drop constraint email_intakes_art_id_fkey,
  drop constraint email_intakes_trip_id_fkey,
  drop constraint email_intakes_idempotency_key_unique,
  add unique (company_id, idempotency_key),
  add constraint email_intakes_art_id_fkey foreign key (company_id, art_id)
    references public.arts (company_id, id) on delete set null (art_id),
  add constraint email_intakes_trip_id_fkey foreign key (company_id, trip_id)
    references public.trips (company_id, id) on delete set null (trip_id);

-- Keep existing files addressable. New files include the tenant in their path.
-- Canonical references also prevent privileged public signing routes from
-- reading files from another company via a forged database value.
alter table public.arts add constraint arts_template_company_path check (
  template_pdf_url is null or template_pdf_url = company_id || '/' || id || '/voucher.pdf'
  or (
    company_id = '00000000-0000-4000-8000-000000000001'
    and template_pdf_url = id || '/voucher.pdf'
  )
);

alter table public.trips add constraint trips_voucher_company_path check (
  signed_pdf_url is null or signed_pdf_url ~
    ('^' || company_id || '/' || art_id || '/[0-9]{4}/[0-9]{2}/' || id || '[.]pdf$')
  or (
    company_id = '00000000-0000-4000-8000-000000000001'
    and (
      signed_pdf_url ~ ('^' || art_id || '/[0-9]{4}/[0-9]{2}/' || id || '[.]pdf$')
      or signed_pdf_url ~ '^billing-qa-[a-z0-9-]+/[a-z0-9-]+[.]pdf$'
    )
  )
);

drop policy authenticated_manage_art_templates on storage.objects;
create policy company_templates on storage.objects for all to authenticated
using (
  bucket_id = 'art-templates' and (
    name ~ ('^' || (select public.current_company_id()) || '/[0-9a-f-]{36}/voucher[.]pdf$')
    or (
      (select public.current_company_id()) = '00000000-0000-4000-8000-000000000001'
      and exists (select 1 from public.arts where template_pdf_url = storage.objects.name)
    )
  )
)
with check (
  bucket_id = 'art-templates'
  and name ~ ('^' || (select public.current_company_id()) || '/[0-9a-f-]{36}/voucher[.]pdf$')
);

drop policy authenticated_read_signed_vouchers on storage.objects;
create policy company_vouchers on storage.objects for select to authenticated
using (
  bucket_id = 'signed-vouchers'
  and exists (select 1 from public.trips where signed_pdf_url = storage.objects.name)
);

create index on public.arts (template_pdf_url) where template_pdf_url is not null;
create index on public.trips (signed_pdf_url) where signed_pdf_url is not null;
