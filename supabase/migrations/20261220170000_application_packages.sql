-- A package revision and its application are written in one transaction.
create table public.application_packages (
  application_id uuid not null references public.applications(id) on delete cascade,
  revision integer not null check (revision > 0),
  prepared_at timestamptz not null default now(),
  resume_id text,
  resume_file_path text,
  cover_letter_id text,
  cover_letter text,
  portfolio_url text,
  source_url text,
  primary key (application_id,revision)
);

alter table public.application_packages enable row level security;
revoke all on public.application_packages from public, anon, authenticated;
grant select on public.application_packages to authenticated;
create policy own_package_history on public.application_packages for select to authenticated
  using (exists (
    select 1 from public.applications a
    where a.id = application_id and a.user_id = (select auth.uid())
  ));

create function public.record_application_package() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and
    (old.resume_id,old.resume_file_path,old.cover_letter_id,old.cover_letter,old.portfolio_url)
    is not distinct from
    (new.resume_id,new.resume_file_path,new.cover_letter_id,new.cover_letter,new.portfolio_url)
  then return new;
  end if;
  -- Updates on the same parent row serialize concurrent version numbers.
  insert into public.application_packages
    (application_id,revision,resume_id,resume_file_path,cover_letter_id,cover_letter,portfolio_url,source_url)
  values (
    new.id,
    (select coalesce(max(revision),0)+1 from public.application_packages where application_id=new.id),
    new.resume_id,new.resume_file_path,new.cover_letter_id,new.cover_letter,new.portfolio_url,
    new.job_snapshot->>'source_url'
  );
  return new;
end;
$$;
revoke all on function public.record_application_package() from public,anon,authenticated;
create trigger record_application_package
after insert or update of resume_id,resume_file_path,cover_letter_id,cover_letter,portfolio_url
on public.applications for each row execute function public.record_application_package();
