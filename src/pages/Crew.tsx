import { useNavigate } from 'react-router-dom'
import { Crown, Flame, Trophy, Swords } from 'lucide-react'
import { useStore } from '../lib/store'
import { Avatar, Card, Pill, Screen, SectionTitle } from '../components/ui'
import CrewSetup from '../components/CrewSetup'
import { bestE1rm, prsInWorkout, sessionsInWeek, weekStreak, workoutVolume } from '../lib/stats'
import { dots } from '../lib/strength'
import { fmt } from '../lib/progression'
import { cx, kg, relDay, tonnes } from '../lib/util'
import type { Big3, Profile } from '../lib/types'

const LIFTS: { key: Big3; label: string }[] = [{ key: 'squat', label: 'Squat' }, { key: 'bench', label: 'Bench' }, { key: 'deadlift', label: 'Deadlift' }]

export default function Crew() {
  const { me, buddies, crews, workouts, exercises, profiles, exById } = useStore()
  const nav = useNavigate()
  const buddy = buddies[0]

  if (!crews.length || !buddy) {
    return (
      <Screen title="Crew">
        <p className="mb-4 text-[15px] text-muted">{crews.length ? 'Waiting for your buddy to join. Send them the code below.' : 'Link up with your gym buddy to compare lifts and cheer each other on.'}</p>
        <CrewSetup />
      </Screen>
    )
  }

  const wOf = (p: Profile) => workouts.filter((w) => w.user_id === p.id)
  const stat = (p: Profile) => {
    const ws = wOf(p)
    const lifts = Object.fromEntries(LIFTS.map((l) => { const ex = exercises.find((e) => e.big3 === l.key); return [l.key, ex ? bestE1rm(ws, ex.id) : 0] })) as Record<Big3, number>
    const total = lifts.squat + lifts.bench + lifts.deadlift
    const since = Date.now() - 30 * 864e5
    const recent = ws.filter((w) => +new Date(w.started_at) >= since)
    return {
      lifts, total,
      dots: total && p.sex && p.bodyweight_kg && lifts.squat && lifts.bench && lifts.deadlift ? dots(total, Number(p.bodyweight_kg), p.sex) : 0,
      week: sessionsInWeek(workouts, p.id), streak: weekStreak(workouts, p.id, p.weekly_goal),
      sessions30: recent.length, volume30: recent.reduce((a, w) => a + workoutVolume(w), 0),
    }
  }
  const a = stat(me!), b = stat(buddy)

  const rows: { label: string; a: number; b: number; fmt: (n: number) => string }[] = [
    ...LIFTS.map((l) => ({ label: l.label, a: a.lifts[l.key], b: b.lifts[l.key], fmt: (n: number) => (n ? kg(n, 0) : '–') })),
    { label: 'Total', a: a.total, b: b.total, fmt: (n: number) => (n ? kg(n, 0) : '–') },
    { label: 'DOTS', a: a.dots, b: b.dots, fmt: (n: number) => (n ? String(Math.round(n)) : '–') },
  ]
  const feed = workouts.slice(0, 30)

  return (
    <Screen title="Crew">
      <Card>
        <div className="flex items-center justify-between">
          <div className="flex flex-col items-center gap-1"><Avatar name={me!.display_name} color={me!.color} size={52} /><div className="text-[14px] font-semibold">You</div></div>
          <div className="flex flex-col items-center text-muted"><Swords size={22} /><div className="text-[11px] font-semibold uppercase tracking-wider">Head to head</div></div>
          <div className="flex flex-col items-center gap-1"><Avatar name={buddy.display_name} color={buddy.color} size={52} /><div className="text-[14px] font-semibold">{buddy.display_name.split(' ')[0]}</div></div>
        </div>
        <div className="mt-4 space-y-3">
          {rows.map((r) => {
            const sum = r.a + r.b || 1
            const lead = r.a === r.b ? 0 : r.a > r.b ? -1 : 1
            return (
              <div key={r.label}>
                <div className="flex items-center justify-between text-[15px]">
                  <span className={cx('num flex items-center gap-1 font-bold', lead === -1 && 'text-accent')}>{lead === -1 && <Crown size={14} />}{r.fmt(r.a)}</span>
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-muted">{r.label}</span>
                  <span className={cx('num flex items-center gap-1 font-bold')} style={lead === 1 ? { color: buddy.color } : undefined}>{r.fmt(r.b)}{lead === 1 && <Crown size={14} />}</span>
                </div>
                <div className="mt-1 flex h-1.5 gap-1 overflow-hidden rounded-full">
                  <div className="rounded-full" style={{ width: `${(r.a / sum) * 100}%`, background: me!.color }} />
                  <div className="rounded-full" style={{ width: `${(r.b / sum) * 100}%`, background: buddy.color }} />
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-3 text-center text-[12px] text-dim">Lifts are best estimated 1RMs. DOTS adjusts for bodyweight, so it's the fair pound-for-pound comparison.</div>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {[{ p: me!, s: a, label: 'You' }, { p: buddy, s: b, label: buddy.display_name.split(' ')[0] }].map(({ p, s, label }) => (
          <Card key={p.id}>
            <div className="text-[13px] font-semibold" style={{ color: p.color }}>{label}</div>
            <div className="num mt-1 text-[22px] font-bold">{s.week}/{p.weekly_goal}<span className="text-[13px] font-medium text-muted"> this week</span></div>
            <div className="mt-1 flex items-center gap-1 text-[13px] text-gold"><Flame size={14} />{s.streak} wk streak</div>
            <div className="num mt-1 text-[12px] text-muted">30 days: {s.sessions30} sessions · {tonnes(s.volume30)}</div>
          </Card>
        ))}
      </div>

      <SectionTitle>Feed</SectionTitle>
      <div className="space-y-2">
        {feed.map((w) => {
          const p = profiles[w.user_id]
          const prs = prsInWorkout(w, workouts)
          return (
            <Card key={w.id} onClick={() => nav(`/history/${w.id}`)}>
              <div className="flex items-center gap-3">
                <Avatar name={p?.display_name ?? '?'} color={p?.color ?? '#888'} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-semibold">{w.user_id === me!.id ? 'You' : p?.display_name}</div>
                  <div className="text-[12px] text-muted">{relDay(w.started_at)} · {w.name}</div>
                </div>
                {w.workout_reactions.length > 0 && <span className="text-[13px]">💪 {w.workout_reactions.length}</span>}
              </div>
              {prs.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {prs.filter((x) => x.kind === 'e1rm').slice(0, 3).map((x) => (
                    <Pill key={x.set.id} color="var(--color-gold)"><Trophy size={11} />{exById[x.exerciseId]?.name.replace(/ \(.*\)/, '')} {fmt(Number(x.set.weight_kg))}×{x.set.reps}</Pill>
                  ))}
                </div>
              )}
              <div className="num mt-2 text-[13px] text-muted">{w.workout_sets.length} sets · {tonnes(workoutVolume(w))}</div>
            </Card>
          )
        })}
      </div>

      <SectionTitle>Invite</SectionTitle>
      <CrewSetup />
    </Screen>
  )
}
