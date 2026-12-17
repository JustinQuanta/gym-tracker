alter table public.profiles add column exercise_prefs jsonb not null default '{}'::jsonb;
-- {exercise_id: {rep_min, rep_max, increment_kg, rest_sec}}
