# IronPair: gym tracker for your crew

A workout tracker for you and your gym buddy, installable on iPhone and Android. Log your sets, get a smart target for next session, compare your lifts with strength standards, and see how you stack up against each other.

## Features

- **Fast set logging**: a "Previous" column, targets pre-filled, one tap to complete a set, and set types (warm-up, working, drop, failure) with optional RPE.
- **Smart targets**: double progression (add weight once every set hits the top of the rep range). It suggests a deload after two misses in a row, eases you back in after 3+ weeks off, and flags stalls. Rep range, increment and rest time can be set per exercise.
- **Rest timer**: starts after each set with that exercise's rest, shows the next set, counts overtime, records rest taken between sets (and the average), can be started by hand, and keeps the screen on during a workout. Barbell weights are typed as plates on one side by default (the app adds the bar, adjustable per exercise, and stores the total); dumbbell weights are logged per dumbbell (a pair of 20s = 20 kg). Plus a **warm-up generator** (two ramp-up sets: barbells about 50% × 5 then 75% × 3; dumbbells, machines and cables about 50% × 8 then 75% × 4) and a **plate calculator** (kg plates), with a live plate picture under each barbell exercise for the next set.
- **PR detection** with a live pop-up during the workout and a summary afterwards.
- **Strength standards**: bench, squat and deadlift vs bodyweight-ratio tiers (Beginner to Elite, with a percentile), age-adjusted, plus your DOTS score and the 90th percentile of raw powerlifters (from a 2024 study of 809,986 meet entries).
- **Crew**: link up with an invite code (up to 10 people). You get a leaderboard that ranks the crew by **% improvement on their own baseline** (Big 3, or all weighted exercises averaged, with a 2-session minimum and a +50% cap per exercise), consistency against their own weekly goal, PRs and DOTS, over 4 weeks, 12 weeks or all time. Plus head-to-head with any crew mate (Big 3, DOTS, and every other shared exercise per kg of bodyweight), everyone on the same progress charts and strength ladders, weekly streaks, a shared feed and 💪 reactions.
- **In-app guide**: the **?** on Home (and Settings → Help) opens a short tour of every feature. Screens link to the relevant topic.
- **Account recovery**: "Forgot password?" emails a link that opens a set-new-password screen.
- **Goals**: a target for any exercise in the library (estimated 1RM for weighted moves, reps in one set for bodyweight moves like pull-ups, seconds for planks) or a bodyweight target, with suggested next milestones and a projected date from your recent trend.
- **Reminders (web push)**: gym-day reminders at your chosen time, a Friday nudge if you're behind your weekly goal, and an alert when your buddy trains or hits a PR.
- **Works offline**: a workout in progress survives the app closing, and finished workouts sync when you're back online.
- **Templates** (unlimited, planned on their own page with no clock running): build your own, add a suggested one (Big 3 Day / Upper / Lower) or copy a crew mate's. **Start workout** previews a template before the clock starts, and the clock can be restarted if you started early.
- In-app time and date pickers (the browser's own dialogs can push their buttons off-screen on Android with large display sizes).
- History calendar, bodyweight log, CSV export.

## Stack

- React 19 + TypeScript + Vite + Tailwind CSS v4, installable as a PWA (vite-plugin-pwa, custom service worker in `src/sw.ts`)
- Supabase: Postgres with row-level security, Auth, Edge Functions, pg_cron, Vault
- GitHub Pages hosting, deployed by `.github/workflows/deploy.yml` on every push to `main`

## Install on your phone

- **iPhone**: open the site in **Safari**, tap Share, then **Add to Home Screen**. Open the app from the icon; reminders only work from there.
- **Android**: open the site in **Chrome**, tap ⋮, then **Install app**.

Then turn on reminders in **Settings → Reminders**.

## Development

```bash
npm install
cp .env.example .env
npm run dev
```

```bash
npm test
```

## Backend layout

- `supabase/migrations/` holds the database schema, RLS policies and RPCs (`save_workout`, `create_crew`, `join_crew`).
- `supabase/functions/notify-crew` runs after a workout is saved. It pushes to crew mates (with PRs) and handles test pushes.
- `supabase/functions/send-reminders` runs every 15 minutes via pg_cron. It sends gym-day reminders and the Friday nudge.
- Push keys (`vapid_keys`) and the cron secret (`cron_secret`) live in Supabase Vault, never in this repo.

The Supabase URL, publishable key and VAPID *public* key in the workflow and `.env.example` are meant to be public. Each user's data is protected by row-level security: you can only read your own data and that of people in your crew.
