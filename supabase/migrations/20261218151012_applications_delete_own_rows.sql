grant delete on table public.applications to authenticated;

drop policy if exists "Users can delete own applications" on public.applications;

create policy "Users can delete own applications"
  on public.applications for delete to authenticated
  using ((select auth.uid()) = user_id);