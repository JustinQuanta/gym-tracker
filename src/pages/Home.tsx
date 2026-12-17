import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Flame, Trophy, Target, ChevronRight, CloudOff, Sparkles, CircleHelp, X, BookOpen, Play, ClipboardList } from 'lucide-react'
import { useStore } from '../lib/store'
import { Avatar, Card, Ring, SectionTitle, Screen, Bar, Pill } from '../components/ui'
import StartSheet from '../components/StartSheet'
import { GUIDE_SEEN_KEY } from './Guide'
import { exerciseHistory, sessionsInWeek, weekStreak, prsInWorkout } from '../lib/stats'
import { recommend, settingsFor } from '../lib/progression'
import { ageFromBirthYear, standardFor } from '../lib/strength'
import { kg, relDay } from '../lib/util'
import { fmtGoalValue, goalProgress, goalTitle } from '../lib/goals'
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
  const [showTour, setShowTour] = useState(() => !localStorage.getItem(GUIDE_SEEN_KEY))
  const hideTour = () => { localStorage.setItem(GUIDE_SEEN_KEY, '1'); setShowTour(false) }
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
      right={<>
        <button onClick={() => nav('/guide')} aria-label="How to use IronPair" className="press rounded-full p-1 text-muted"><CircleHelp size={24} /></button>
        <button onClick={() => nav('/settings')} aria-label="Settings"><Avatar name={me!.display_name} color={me!.color} size={34} /></button>
      </>}>
      {showTour && (
        <Card className="mb-3 flex items-center gap-3 bg-accent/10" onClick={() => nav('/guide')}>
          <div className="rounded-xl bg-accent/20 p-2 text-accent"><BookOpen size={20} /></div>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-semibold">New here? Take the 2-minute tour</div>
            <div className="text-[13px] text-muted">Logging, smart targets, the leaderboard and reminders.</div>
          </div>
          <button onClick={(e) => { e.stopPropagation(); hideTour() }} aria-label="Dismiss" className="p-1 text-muted"><X size={18} /></button>
        </Card>
      )}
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
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px]">
            <span className="flex items-center gap-1 text-gold"><Flame size={15} />{streak} week streak</span>
            {buddies.map((b) => <span key={b.id} className="num flex items-center gap-1" style={{ color: b.color }}>{b.display_name.split(' ')[0]}: {sessionsInWeek(workouts, b.id)}/{b.weekly_goal}</span>)}
          </div>
        </div>
      </Card>

      <div className="mt-3 flex gap-2">
        <button onClick={() => setStartOpen(true)} className="press flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-accent text-[17px] font-bold text-accent-ink"><Play size={18} fill="currentColor" />Start workout</button>
        <button onClick={() => nav('/templates')} className="press flex h-14 items-center justify-center gap-2 rounded-full bg-surface-2 px-5 text-[15px] font-semibold"><ClipboardList size={18} className="text-accent" />Templates</button>
      </div>

      {/* Smart targets */}
      <SectionTitle action={<button onClick={() => nav('/guide?s=targets')} className="flex items-center gap-1 text-[12px] text-accent"><Sparkles size={13} />How targets work</button>}>Next session</SectionTitle>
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
            const ex = g.exercise_id ? exById[g.exercise_id] ?? null : null
            const p = goalProgress(g, myWorkouts, ex, me!.bodyweight_kg)
            return (
              <Card key={g.id} onClick={() => nav('/goals')} className="py-3.5">
                <div className="mb-2 flex items-center justify-between gap-2 text-[15px]">
                  <span className="flex min-w-0 items-center gap-2 font-semibold"><Target size={16} className="shrink-0 text-accent" /><span className="truncate">{goalTitle(g, ex)}</span></span>
                  <span className="num shrink-0 text-[13px] text-muted">{fmtGoalValue(g.kind, p.current, ex)}</span>
                </div>
                <Bar value={p.pct} max={1} />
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
