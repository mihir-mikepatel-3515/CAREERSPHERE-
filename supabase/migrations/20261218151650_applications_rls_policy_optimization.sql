drop policy if exists "Users can read own applications" on public.applications;
drop policy if exists "Admins can read all applications" on public.applications;

create policy "Users and admins can read applications"
  on public.applications for select to authenticated
  using (
    (select auth.uid()) = user_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Users can create own applications" on public.applications;
create policy "Users can create own applications"
  on public.applications for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own applications" on public.applications;
create policy "Users can update own applications"
  on public.applications for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);