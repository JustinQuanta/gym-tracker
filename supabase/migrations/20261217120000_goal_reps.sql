-- Allow max-reps goals (pull-ups, dips, planks…). target_kg/start_kg hold reps (or seconds) for this kind.
alter table public.goals drop constraint if exists goals_kind_check;
alter table public.goals add constraint goals_kind_check check (kind in ('e1rm', 'reps', 'bodyweight'));
