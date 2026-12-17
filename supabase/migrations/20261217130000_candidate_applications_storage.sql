-- Private candidate resumes and tracker notes. Safe to apply repeatedly.
alter table public.applications add column if not exists notes text not null default '';
alter table public.applications add column if not exists interview_at timestamptz;
alter table public.applications add column if not exists cover_letter_id text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'candidate-resumes',
  'candidate-resumes',
  false,
  5242880,
  array['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Candidate can read own resumes" on storage.objects;
create policy "Candidate can read own resumes"
  on storage.objects for select to authenticated
  using (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Candidate can upload own resumes" on storage.objects;
create policy "Candidate can upload own resumes"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Candidate can update own resumes" on storage.objects;
create policy "Candidate can update own resumes"
  on storage.objects for update to authenticated
  using (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Candidate can delete own resumes" on storage.objects;
create policy "Candidate can delete own resumes"
  on storage.objects for delete to authenticated
  using (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
