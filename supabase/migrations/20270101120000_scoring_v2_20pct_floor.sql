-- Scoring v2.0.0: replace fixed 80% recommendation floor with 20% minimum
-- and update weights to the 6-category 100-point deterministic rubric:
-- skills 40, experience 25, role 10, education 10, location 10, salary 5.
-- Invalidate cached recommendations calculated under v1.

delete from public.job_recommendation_cache;

update public.job_matching_settings
set settings = jsonb_set(
      jsonb_set(settings, '{minimumScore}', '20'::jsonb, true),
      '{weights}',
      '{"skills":40,"experience":25,"role":10,"education":10,"location":10,"salary":5}'::jsonb,
      true
    ),
    updated_at = now()
where singleton = true
  and coalesce((settings->>'minimumScore')::numeric, 80) = 80;
