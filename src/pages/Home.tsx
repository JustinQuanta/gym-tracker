import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Flame, Trophy, Target, ChevronRight, CloudOff, Sparkles } from 'lucide-react'
import { useStore } from '../lib/store'
import { Avatar, Card, Ring, SectionTitle, Screen, Bar, Pill } from '../components/ui'
import StartSheet from '../components/StartSheet'
import { exerciseHistory, sessionsInWeek, weekStreak, prsInWorkout } from '../lib/stats'
import { recommend, settingsFor } from '../lib/progression'
import { ageFromBirthYear, standardFor } from '../lib/strength'
import { kg, relDay } from '../lib/util'
import type { Big3 } from '../lib/types'

const BIG3: { key: Big3; label: string }[] = [
  { key: 'squat', label: 'Squat' },
  { key: 'bench', label: 'Bench' },
  { key: 'deadlift', label: 'Deadlift' },
]

export default function Home() {
  const { me, buddies, workouts, myWorkouts, exercises, goals, exById, pending, profiles } = useStore()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [startOpen, setStartOpen] = useState(false)
  useEffect(() => { if (params.get('start')) { setStartOpen(true); setParams({}, { replace: true }) } }, [params, setParams])

  const done = sessionsInWeek(workouts, me!.id)
  const streak = weekStreak(workouts, me!.id, me!.weekly_goal)
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const big3 = useMemo(() => BIG3.flatMap(({ key, label }) => {
    const ex = exercises.find((e) => e.big3 === key)
    if (!ex) return []
    const hist = exerciseHistory(myWorkouts, ex.id)
    const rec = recommend(hist, settingsFor(ex, me!.exercise_prefs?.[ex.id]))
    const best = hist.length ? Math.max(...hist.map((h) => h.bestE1rm)) : 0
    const std = best && me!.sex && me!.bodyweight_kg ? standardFor(key, best, Number(me!.bodyweight_kg), me!.sex, ageFromBirthYear(me!.birth_year)) : null
    return [{ key, label, ex, rec, best, std }]
  }), [exercises, myWorkouts, me])

  const feed = workouts.slice(0, 1).concat(workouts.filter((w) => w.user_id !== me!.id).slice(0, 1)).filter((w, i, a) => a.findIndex((x) => x.id === w.id) === i)
  const activeGoals = goals.filter((g) => g.user_id === me!.id && !g.achieved_at).slice(0, 2)

  return (
    <Screen title={<span>{greet},<br /><span className="text-accent">{me!.display_name.split(' ')[0]}</span></span>}
      right={<button onClick={() => nav('/settings')} aria-label="Settings"><Avatar name={me!.display_name} color={me!.color} size={34} /></button>}>
      {pending > 0 && (
        <div className="mb-3 flex items-center gap-2 rounded-2xl bg-gold/10 px-4 py-3 text-[13px] text-gold"><CloudOff size={16} />{pending} workout{pending > 1 ? 's' : ''} waiting to sync. They'll upload when you're back online.</div>
      )}

      {/* Weekly goal */}
      <Card className="flex items-center gap-4">
        <Ring value={done} max={me!.weekly_goal} size={76} stroke={8}>
          <div className="text-center leading-none"><div className="num text-[22px] font-bold">{done}</div><div className="text-[11px] text-muted">of {me!.weekly_goal}</div></div>
        </Ring>
        <div className="flex-1">
          <div className="text-[13px] text-muted">This week</div>
          <div className="text-[17px] font-semibold">{done >= me!.weekly_goal ? 'Weekly goal smashed 🎉' : `${me!.weekly_goal - done} session${me!.weekly_goal - done > 1 ? 's' : ''} to go`}</div>
          <div className="mt-1 flex items-center gap-3 text-[13px]">
            <span className="flex items-center gap-1 text-gold"><Flame size={15} />{streak} week streak</span>
            {buddies[0] && <span className="flex items-center gap-1 text-buddy">{buddies[0].display_name.split(' ')[0]}: {sessionsInWeek(workouts, buddies[0].id)}/{buddies[0].weekly_goal}</span>}
          </div>
        </div>
      </Card>

      <button onClick={() => setStartOpen(true)} className="press mt-3 flex h-14 w-full items-center justify-center rounded-full bg-accent text-[17px] font-bold text-accent-ink">Start workout</button>

      {/* Smart targets */}
      <SectionTitle action={<span className="flex items-center gap-1 text-[12px] text-accent"><Sparkles size={13} />Smart targets</span>}>Next session</SectionTitle>
      <div className="space-y-2">
        {big3.map((b) => (
          <Card key={b.key} onClick={() => nav(`/progress/${b.ex.id}`)} className="flex items-center gap-3 py-3.5">
            <div className="w-[92px] shrink-0">
              <div className="text-[15px] font-semibold">{b.label}</div>
              <div className="num text-[12px] text-muted">{b.best ? `e1RM ${kg(b.best, 0)} kg` : 'No data yet'}</div>
              {b.std && <div className="mt-1"><Pill>{b.std.tier}</Pill></div>}
            </div>
            <div className="min-w-0 flex-1 border-l border-line pl-3">
              <div className="text-[15px] font-semibold leading-snug">{b.rec.headline}</div>
              <div className="text-[12px] text-muted">{b.rec.weight ? `${b.rec.sets} set${b.rec.sets > 1 ? 's' : ''} · ` : ''}{b.rec.kind === 'increase' ? 'Time to add weight' : b.rec.kind === 'deload' ? 'Deload and rebuild' : b.rec.kind === 'return' ? 'Welcome back' : b.rec.kind === 'start' ? 'Set your baseline' : 'Build reps'}</div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-dim" />
          </Card>
        ))}
      </div>

      {/* Goals */}
      <SectionTitle action={<button className="text-[13px] font-semibold text-accent" onClick={() => nav('/goals')}>{activeGoals.length ? 'All goals' : 'Set a goal'}</button>}>Goals</SectionTitle>
      {activeGoals.length ? (
        <div className="space-y-2">
          {activeGoals.map((g) => {
            const ex = g.exercise_id ? exById[g.exercise_id] : null
            const cur = ex ? Math.max(0, ...exerciseHistory(myWorkouts, ex.id).map((h) => h.bestE1rm)) : Number(me!.bodyweight_kg)
            const start = Number(g.start_kg ?? 0)
            const pct = g.kind === 'e1rm' ? (cur - start) / Math.max(1, Number(g.target_kg) - start) : 0
            return (
              <Card key={g.id} onClick={() => nav('/goals')} className="py-3.5">
                <div className="mb-2 flex items-center justify-between text-[15px]">
                  <span className="flex items-center gap-2 font-semibold"><Target size={16} className="text-accent" />{ex?.name.replace(/ \(.*\)/, '') ?? 'Bodyweight'} {kg(Number(g.target_kg))} kg</span>
                  <span className="num text-[13px] text-muted">{kg(cur, 1)} kg</span>
                </div>
                <Bar value={Math.max(0, pct)} max={1} />
              </Card>
            )
          })}
        </div>
      ) : (
        <Card onClick={() => nav('/goals')} className="flex items-center gap-3 text-[14px] text-muted"><Target size={20} className="text-accent" />Pick a target (e.g. a 100 kg bench) and we'll project when you'll hit it.</Card>
      )}

      {/* Activity */}
      {feed.length > 0 && (
        <>
          <SectionTitle action={<button className="text-[13px] font-semibold text-accent" onClick={() => nav('/crew')}>Crew feed</button>}>Latest activity</SectionTitle>
          <div className="space-y-2">
            {feed.map((w) => {
              const p = profiles[w.user_id]
              const prs = prsInWorkout(w, workouts)
              return (
                <Card key={w.id} onClick={() => nav(`/history/${w.id}`)} className="flex items-center gap-3 py-3.5">
                  <Avatar name={p?.display_name ?? '?'} color={p?.color ?? '#888'} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-semibold">{w.user_id === me!.id ? 'You' : p?.display_name} · {w.name}</div>
                    <div className="text-[12px] text-muted">{relDay(w.started_at)} · {new Set(w.workout_sets.map((s) => s.exercise_id)).size} exercises · {w.workout_sets.length} sets</div>
                  </div>
                  {prs.length > 0 && <Pill color="var(--color-gold)"><Trophy size={11} />{prs.length} PR</Pill>}
                </Card>
              )
            })}
          </div>
        </>
      )}

      <StartSheet open={startOpen} onClose={() => setStartOpen(false)} />
    </Screen>
  )
}
