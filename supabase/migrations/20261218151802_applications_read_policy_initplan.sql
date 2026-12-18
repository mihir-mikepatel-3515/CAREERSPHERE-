drop policy if exists "Users and admins can read applications" on public.applications;

create policy "Users and admins can read applications"
  on public.applications for select to authenticated
  using (
    (select auth.uid()) = user_id
    or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );