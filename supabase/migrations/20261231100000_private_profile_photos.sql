-- Keep object paths intact so the authenticated app can resolve existing references.
update storage.buckets set public = false where id = 'profile-photos';

-- All profile photo reads and mutations go through the owner-checked app API.
drop policy if exists "Public can read profile photos" on storage.objects;
drop policy if exists "Candidate can upload own profile photo" on storage.objects;
drop policy if exists "Candidate can update own profile photo" on storage.objects;
drop policy if exists "Candidate can delete own profile photo" on storage.objects;
