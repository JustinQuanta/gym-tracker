-- Barbell weights can be typed as plates on one side (the app adds the bar and stores the total).
alter table public.profiles add column if not exists plate_entry boolean not null default true;
