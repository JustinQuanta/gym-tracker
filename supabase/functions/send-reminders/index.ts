// Runs every 15 min (pg_cron). Sends gym-day reminders and a Friday "behind on your weekly goal" nudge.
import { admin, appSecret, pushToUsers } from "./push.ts";

function local(tz: string, d = new Date()) {
  let zone = tz;
  try { new Intl.DateTimeFormat("en-US", { timeZone: zone }); } catch { zone = "UTC"; }
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(d).map((x) => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sun
  return { date, weekday, minutes: (Number(p.hour) % 24) * 60 + Number(p.minute), zone };
}
const addDays = (date: string, n: number) => new Date(new Date(`${date}T00:00:00Z`).getTime() + n * 864e5).toISOString().slice(0, 10);
const WINDOW = 120; // minutes after the reminder time we still send (covers cron jitter)

Deno.serve(async (req) => {
  if (req.headers.get("x-cron-secret") !== await appSecret("cron_secret")) return new Response("forbidden", { status: 403 });

  const { data: users } = await admin.from("profiles").select("*").eq("reminders_enabled", true);
  if (!users?.length) return Response.json({ checked: 0 });
  const allIds = users.map((u) => u.id);
  const since = new Date(Date.now() - 9 * 864e5).toISOString();
  const { data: recent } = await admin.from("workouts").select("user_id, started_at").gte("started_at", since);
  const { data: members } = await admin.from("crew_members").select("crew_id, user_id");
  const { data: names } = await admin.from("profiles").select("id, display_name, timezone");

  const results: Record<string, string> = {};
  for (const u of users) {
    const L = local(u.timezone);
    const [h, m] = String(u.reminder_time).split(":").map(Number);
    const at = h * 60 + m;
    const weekStart = addDays(L.date, -((L.weekday + 6) % 7));
    const mine = (recent ?? []).filter((w) => w.user_id === u.id).map((w) => local(L.zone, new Date(w.started_at)).date);
    const doneWeek = mine.filter((d) => d >= weekStart).length;
    const trainedToday = mine.includes(L.date);
    const inWindow = L.minutes >= at && L.minutes < at + WINDOW;
    // buddy context
    const crewIds = (members ?? []).filter((x) => x.user_id === u.id).map((x) => x.crew_id);
    const buddyId = (members ?? []).find((x) => crewIds.includes(x.crew_id) && x.user_id !== u.id)?.user_id;
    const buddy = (names ?? []).find((n) => n.id === buddyId);
    const buddyWeek = buddy ? (recent ?? []).filter((w) => w.user_id === buddy.id && local(L.zone, new Date(w.started_at)).date >= weekStart).length : null;
    const buddyLine = buddy && buddyWeek != null ? ` ${String(buddy.display_name).split(" ")[0]} is on ${buddyWeek} this week.` : "";

    if (inWindow && u.reminder_days.includes(L.weekday) && u.last_reminded_on !== L.date && !trainedToday) {
      await pushToUsers([u.id], {
        title: "Gym day 🏋️",
        body: `You're at ${doneWeek}/${u.weekly_goal} sessions this week. Your next targets are ready.${buddyLine}`,
        url: "./", tag: "reminder",
      });
      await admin.from("profiles").update({ last_reminded_on: L.date }).eq("id", u.id);
      results[u.id] = "reminded";
      continue;
    }
    if (inWindow && L.weekday === 5 && doneWeek < u.weekly_goal && u.last_nudged_on !== L.date && !trainedToday) {
      const left = u.weekly_goal - doneWeek;
      await pushToUsers([u.id], {
        title: "Weekly goal check-in 🎯",
        body: `${doneWeek}/${u.weekly_goal} sessions so far. ${left} more this weekend keeps your streak alive.${buddyLine}`,
        url: "./", tag: "nudge",
      });
      await admin.from("profiles").update({ last_nudged_on: L.date }).eq("id", u.id);
      results[u.id] = "nudged";
    }
  }
  return Response.json({ checked: allIds.length, results });
});
