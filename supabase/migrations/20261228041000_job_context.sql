alter table public.applications add column if not exists preparation_stage text check (preparation_stage in ('Saved','Preparing Application','Ready to Apply','Application Opened'));
alter table public.jobs add column if not exists listing_details text check (length(listing_details)<=12000),
 add column if not exists recruitment jsonb;
notify pgrst,'reload schema';
