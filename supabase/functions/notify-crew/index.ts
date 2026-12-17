// Called by the app after a workout is saved: tells crew mates (with PRs), or sends a test push to yourself.
import { admin, pushToUsers } from "./push.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const e1rm = (w: number, r: number) => (r <= 1 ? w : w * (1 + Math.min(r, 12) / 30));
const fmt = (n: number) => String(Math.round(n * 100) / 100);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await admin.auth.getUser(jwt);
  const user = auth?.user;
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await req.json().catch(() => ({}));

  if (body.test) {
    const sent = await pushToUsers([user.id], { title: "IronPair ✅", body: "Notifications are working. See you at the gym!", tag: "test" });
    return json({ sent });
  }

  const { data: w } = await admin.from("workouts").select("*, workout_sets(*)").eq("id", body.workout_id).single();
  if (!w || w.user_id !== user.id) return json({ error: "not found" }, 404);
  if (w.notified_at) return json({ skipped: "already notified" });
  await admin.from("workouts").update({ notified_at: new Date().toISOString() }).eq("id", w.id);
  // Only announce recent workouts (not back-filled old ones)
  if (Date.now() - new Date(w.ended_at ?? w.started_at).getTime() > 12 * 3600e3) return json({ skipped: "old workout" });

  const { data: me } = await admin.from("profiles").select("display_name").eq("id", user.id).single();
  const { data: myCrews } = await admin.from("crew_members").select("crew_id").eq("user_id", user.id);
  const crewIds = (myCrews ?? []).map((c) => c.crew_id);
  if (!crewIds.length) return json({ sent: 0 });
  const { data: mates } = await admin.from("crew_members").select("user_id").in("crew_id", crewIds).neq("user_id", user.id);
  const mateIds = [...new Set((mates ?? []).map((m) => m.user_id))];

  // PR detection vs. this user's earlier workouts
  type S = { exercise_id: string; weight_kg: number; reps: number; set_type: string };
  const sets = (w.workout_sets as S[]).filter((s) => s.set_type !== "warmup");
  const exIds = [...new Set(sets.map((s) => s.exercise_id))];
  const { data: prev } = await admin.from("workout_sets")
    .select("exercise_id, weight_kg, reps, set_type, workouts!inner(started_at, user_id)")
    .in("exercise_id", exIds).eq("user_id", user.id).neq("workout_id", w.id).neq("set_type", "warmup")
    .lt("workouts.started_at", w.started_at);
  const { data: exs } = await admin.from("exercises").select("id, name").in("id", exIds);
  const names = Object.fromEntries((exs ?? []).map((e) => [e.id, String(e.name).replace(/ \(.*\)/, "")]));
  const prs: string[] = [];
  for (const ex of exIds) {
    const before = (prev ?? []).filter((p) => p.exercise_id === ex);
    if (!before.length) continue;
    const prevBest = Math.max(...before.map((p) => e1rm(Number(p.weight_kg), p.reps)));
    const best = sets.filter((s) => s.exercise_id === ex).reduce((a, s) => (e1rm(Number(s.weight_kg), s.reps) > e1rm(Number(a.weight_kg), a.reps) ? s : a));
    if (e1rm(Number(best.weight_kg), best.reps) > prevBest + 0.01) prs.push(`${names[ex]} ${fmt(Number(best.weight_kg))}×${best.reps}`);
  }
  const volume = sets.reduce((a, s) => a + Number(s.weight_kg) * s.reps, 0);
  const mins = w.ended_at ? Math.round((new Date(w.ended_at).getTime() - new Date(w.started_at).getTime()) / 60000) : 0;
  const who = me?.display_name ?? "Your buddy";
  const msg = prs.length
    ? { title: `🏆 ${who} hit ${prs.length} PR${prs.length > 1 ? "s" : ""}!`, body: `${prs.slice(0, 3).join(" · ")}. Send them a 💪` }
    : { title: `${who} just trained 💪`, body: `${w.name}: ${sets.length} sets${mins ? ` in ${mins} min` : ""} · ${(volume / 1000).toFixed(1)} t lifted. Your move.` };
  const sent = await pushToUsers(mateIds, { ...msg, url: `./#/history/${w.id}`, tag: `workout-${w.id}` });
  return json({ sent, prs });
});
