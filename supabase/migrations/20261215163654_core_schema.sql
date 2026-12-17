-- ============ PROFILES ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Lifter',
  sex text check (sex in ('male','female')),
  birth_year int check (birth_year between 1920 and 2020),
  bodyweight_kg numeric(5,1) check (bodyweight_kg between 30 and 300),
  weekly_goal int not null default 2 check (weekly_goal between 1 and 7),
  reminders_enabled boolean not null default false,
  reminder_days int[] not null default '{1,4}',
  reminder_time time not null default '18:00',
  timezone text not null default 'UTC',
  color text not null default '#C6F432',
  last_reminded_on date,
  last_nudged_on date,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(new.email,'@',1)));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ============ CREWS (you + your gym buddy) ============
create table public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Gym Crew',
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,6)),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.crew_members (
  crew_id uuid not null references public.crews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
create index on public.crew_members(user_id);

-- true when target is me or shares a crew with me
create or replace function public.is_buddy(target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select target = (select auth.uid()) or exists (
    select 1 from public.crew_members a
    join public.crew_members b on a.crew_id = b.crew_id
    where a.user_id = (select auth.uid()) and b.user_id = target
  );
$$;

-- ============ EXERCISES ============
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  muscle_group text not null,
  equipment text not null check (equipment in ('barbell','dumbbell','machine','cable','bodyweight','kettlebell','other')),
  big3 text check (big3 in ('squat','bench','deadlift')),
  increment_kg numeric(4,2) not null default 2.5,
  rep_min int not null default 8,
  rep_max int not null default 12,
  created_by uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.exercises(created_by);

-- ============ ROUTINES (templates) ============
create table public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  notes text,
  items jsonb not null default '[]'::jsonb,  -- [{exercise_id, sets}]
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.routines(user_id);

-- ============ WORKOUTS & SETS ============
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default 'Workout',
  started_at timestamptz not null,
  ended_at timestamptz,
  notes text,
  bodyweight_kg numeric(5,1),
  routine_id uuid references public.routines(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.workouts(user_id, started_at desc);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  exercise_index int not null default 0,
  set_index int not null default 0,
  set_type text not null default 'normal' check (set_type in ('warmup','normal','drop','failure')),
  weight_kg numeric(6,2) not null default 0 check (weight_kg >= 0),
  reps int not null check (reps >= 0 and reps <= 200),
  rpe numeric(3,1) check (rpe between 5 and 10),
  created_at timestamptz not null default now()
);
create index on public.workout_sets(workout_id);
create index on public.workout_sets(user_id, exercise_id);
create index on public.workout_sets(exercise_id);

create table public.workout_reactions (
  workout_id uuid not null references public.workouts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  emoji text not null default '💪',
  created_at timestamptz not null default now(),
  primary key (workout_id, user_id)
);
create index on public.workout_reactions(user_id);

-- ============ BODYWEIGHT, GOALS, PUSH ============
create table public.bodyweights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg numeric(5,1) not null check (weight_kg between 30 and 300),
  unique (user_id, measured_on)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('e1rm','bodyweight')),
  exercise_id uuid references public.exercises(id) on delete cascade,
  target_kg numeric(6,2) not null,
  start_kg numeric(6,2),
  deadline date,
  achieved_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.goals(user_id);
create index on public.goals(exercise_id);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index on public.push_subscriptions(user_id);

-- ============ RLS ============
alter table public.profiles enable row level security;
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.exercises enable row level security;
alter table public.routines enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;
alter table public.workout_reactions enable row level security;
alter table public.bodyweights enable row level security;
alter table public.goals enable row level security;
alter table public.push_subscriptions enable row level security;

create policy "read me and buddies" on public.profiles for select to authenticated using (public.is_buddy(id));
create policy "update own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "read my crews" on public.crews for select to authenticated
  using (exists (select 1 from public.crew_members m where m.crew_id = id and m.user_id = (select auth.uid())));
create policy "rename my crews" on public.crews for update to authenticated
  using (exists (select 1 from public.crew_members m where m.crew_id = id and m.user_id = (select auth.uid())));
create policy "read crew members" on public.crew_members for select to authenticated using (public.is_buddy(user_id));
create policy "leave crew" on public.crew_members for delete to authenticated using (user_id = (select auth.uid()));

create policy "read exercises" on public.exercises for select to authenticated using (created_by is null or public.is_buddy(created_by));
create policy "create own exercises" on public.exercises for insert to authenticated with check (created_by = (select auth.uid()));
create policy "edit own exercises" on public.exercises for update to authenticated using (created_by = (select auth.uid()));
create policy "delete own exercises" on public.exercises for delete to authenticated using (created_by = (select auth.uid()));

-- generic own-write / buddy-read policies
do $$
declare t text;
begin
  foreach t in array array['routines','workouts','workout_sets','bodyweights','goals'] loop
    execute format('create policy "buddy read" on public.%I for select to authenticated using (public.is_buddy(user_id))', t);
    execute format('create policy "own insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own delete" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

create policy "read reactions" on public.workout_reactions for select to authenticated using (public.is_buddy(user_id));
create policy "react to buddy workouts" on public.workout_reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.workouts w where w.id = workout_id and public.is_buddy(w.user_id)));
create policy "remove my reaction" on public.workout_reactions for delete to authenticated using (user_id = (select auth.uid()));

create policy "own push subs" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ============ RPCs ============
create or replace function public.create_crew(crew_name text default 'Gym Crew')
returns public.crews language plpgsql security definer set search_path = '' as $$
declare c public.crews;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  insert into public.crews(name, created_by) values (coalesce(nullif(trim(crew_name),''),'Gym Crew'), (select auth.uid())) returning * into c;
  insert into public.crew_members(crew_id, user_id) values (c.id, (select auth.uid()));
  return c;
end $$;

create or replace function public.join_crew(code text)
returns public.crews language plpgsql security definer set search_path = '' as $$
declare c public.crews; n int;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  select * into c from public.crews where invite_code = upper(trim(code));
  if c.id is null then raise exception 'Invite code not found'; end if;
  select count(*) into n from public.crew_members where crew_id = c.id;
  if n >= 10 then raise exception 'Crew is full'; end if;
  insert into public.crew_members(crew_id, user_id) values (c.id, (select auth.uid())) on conflict do nothing;
  return c;
end $$;

-- atomic, idempotent save of a whole workout (used for new + edited + offline-queued workouts)
create or replace function public.save_workout(payload jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare wid uuid := (payload->>'id')::uuid; uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not signed in'; end if;
  insert into public.workouts(id, user_id, name, started_at, ended_at, notes, bodyweight_kg, routine_id)
  values (wid, uid, coalesce(payload->>'name','Workout'), (payload->>'started_at')::timestamptz,
          (payload->>'ended_at')::timestamptz, payload->>'notes', nullif(payload->>'bodyweight_kg','')::numeric,
          nullif(payload->>'routine_id','')::uuid)
  on conflict (id) do update set name = excluded.name, started_at = excluded.started_at, ended_at = excluded.ended_at,
     notes = excluded.notes, bodyweight_kg = excluded.bodyweight_kg
  where public.workouts.user_id = uid;

  if not exists (select 1 from public.workouts where id = wid and user_id = uid) then
    raise exception 'workout belongs to another user';
  end if;

  delete from public.workout_sets where workout_id = wid;
  insert into public.workout_sets(workout_id, user_id, exercise_id, exercise_index, set_index, set_type, weight_kg, reps, rpe)
  select wid, uid, (s->>'exercise_id')::uuid, (s->>'exercise_index')::int, (s->>'set_index')::int,
         coalesce(s->>'set_type','normal'), coalesce((s->>'weight_kg')::numeric,0), (s->>'reps')::int,
         nullif(s->>'rpe','')::numeric
  from jsonb_array_elements(coalesce(payload->'sets','[]'::jsonb)) s;

  if payload ? 'bodyweight_kg' and nullif(payload->>'bodyweight_kg','') is not null then
    insert into public.bodyweights(user_id, measured_on, weight_kg)
    values (uid, ((payload->>'started_at')::timestamptz at time zone coalesce((select timezone from public.profiles where id = uid),'UTC'))::date,
            (payload->>'bodyweight_kg')::numeric)
    on conflict (user_id, measured_on) do update set weight_kg = excluded.weight_kg;
  end if;
  return wid;
end $$;

revoke execute on function public.create_crew(text) from anon;
revoke execute on function public.join_crew(text) from anon;
revoke execute on function public.save_workout(jsonb) from anon;
revoke execute on function public.is_buddy(uuid) from anon;
revoke execute on function public.handle_new_user() from anon, authenticated;
