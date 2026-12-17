import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, Dumbbell, Trophy, CalendarDays } from 'lucide-react'
import { useStore } from '../lib/store'
import { Card, Empty, Pill, Screen, Segmented } from '../components/ui'
import { durationMin, prsInWorkout, workoutVolume, weekStart } from '../lib/stats'
import { cx, relDay, tonnes } from '../lib/util'

export default function History() {
  const { workouts, me, buddies, exById } = useStore()
  const [who, setWho] = useState<string>(me!.id)
  const nav = useNavigate()
  const list = workouts.filter((w) => w.user_id === who)

  const groups = useMemo(() => {
    const m = new Map<string, typeof list>()
    for (const w of list) {
      const k = new Date(w.started_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      if (!m.has(k)) m.set(k, [])
      m.get(k)!.push(w)
    }
    return [...m.entries()]
  }, [list])

  return (
    <Screen title="History">
      {buddies.length > 0 && (
        <div className="mb-4">
          <Segmented value={who} onChange={setWho} options={[{ value: me!.id, label: 'Me' }, ...buddies.map((b) => ({ value: b.id, label: b.display_name.split(' ')[0] }))]} />
        </div>
      )}
      <Calendar workouts={list} />
      {!list.length && <Empty icon={<Dumbbell size={28} />} title="No workouts yet" body="Finished workouts show up here with your sets, volume and PRs." />}
      {groups.map(([month, ws]) => (
        <div key={month}>
          <div className="mb-2 mt-6 px-1 text-[13px] font-semibold uppercase tracking-wider text-muted">{month} · {ws.length} workouts</div>
          <div className="space-y-2">
            {ws.map((w) => {
              const prs = prsInWorkout(w, workouts)
              const byEx = new Map<string, number>()
              for (const s of w.workout_sets) byEx.set(s.exercise_id, (byEx.get(s.exercise_id) ?? 0) + 1)
              return (
                <Card key={w.id} onClick={() => nav(`/history/${w.id}`)}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[16px] font-semibold">{w.name}</div>
                      <div className="text-[13px] text-muted">{relDay(w.started_at)}</div>
                    </div>
                    {prs.length > 0 && <Pill color="var(--color-gold)"><Trophy size={11} />{prs.length} PR{prs.length > 1 ? 's' : ''}</Pill>}
                  </div>
                  <div className="num mt-2 flex gap-4 text-[13px] text-muted">
                    <span className="flex items-center gap-1"><Clock size={13} />{durationMin(w)} min</span>
                    <span>{tonnes(workoutVolume(w))}</span>
                    <span>{w.workout_sets.length} sets</span>
                  </div>
                  <div className="mt-2 space-y-0.5 text-[14px]">
                    {[...byEx.entries()].slice(0, 5).map(([id, n]) => (
                      <div key={id} className="flex justify-between"><span className="truncate">{exById[id]?.name ?? 'Exercise'}</span><span className="text-muted">{n} sets</span></div>
                    ))}
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      ))}
    </Screen>
  )
}

/** 12-week training calendar (GitHub-style). */
function Calendar({ workouts }: { workouts: { started_at: string }[] }) {
  const days = new Set(workouts.map((w) => new Date(w.started_at).toDateString()))
  const start = weekStart(new Date()); start.setDate(start.getDate() - 7 * 11)
  const weeks = Array.from({ length: 12 }, (_, wi) => Array.from({ length: 7 }, (_, di) => { const d = new Date(start); d.setDate(d.getDate() + wi * 7 + di); return d }))
  const today = new Date()
  return (
    <Card>
      <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-muted"><CalendarDays size={15} />Last 12 weeks</div>
      <div className="flex justify-between gap-1">
        {weeks.map((wk, i) => (
          <div key={i} className="flex flex-1 flex-col gap-1">
            {wk.map((d) => (
              <div key={d.toISOString()} className={cx('aspect-square rounded-[4px]', d > today ? 'bg-transparent' : days.has(d.toDateString()) ? 'bg-accent' : 'bg-surface-3')} />
            ))}
          </div>
        ))}
      </div>
    </Card>
  )
}
