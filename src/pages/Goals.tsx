import { useEffect, useRef, useState } from 'react'
import { Target, Trophy, Plus, Trash2, Sparkles, CalendarClock } from 'lucide-react'
import { useStore } from '../lib/store'
import { Bar, Button, Card, Empty, Field, Input, Pill, Screen, SectionTitle, Segmented, Sheet } from '../components/ui'
import { bestE1rm, exerciseHistory, e1rmTrendPerWeek } from '../lib/stats'
import { ageFromBirthYear, standardFor } from '../lib/strength'
import { supabase } from '../lib/supabase'
import { kg, cx } from '../lib/util'
import type { Goal, Profile } from '../lib/types'

export default function Goals() {
  const { me, goals, buddies, refresh } = useStore()
  const [adding, setAdding] = useState<null | { exercise_id: string | null; target: string; kind: Goal['kind'] }>(null)
  const mine = goals.filter((g) => g.user_id === me!.id)
  const active = mine.filter((g) => !g.achieved_at)
  const done = mine.filter((g) => g.achieved_at)
  const progressOf = useGoalProgress()

  // Auto-complete goals that have been reached
  const tried = useRef(new Set<string>())
  useEffect(() => {
    const reached = active.filter((g) => !tried.current.has(g.id) && progressOf(g, me!).reached)
    reached.forEach((g) => tried.current.add(g.id))
    if (!reached.length) return
    Promise.all(reached.map((g) => supabase.from('goals').update({ achieved_at: new Date().toISOString() }).eq('id', g.id))).then(refresh)
  }, [active, progressOf, me, refresh])

  return (
    <Screen title="Goals" back right={<Button size="sm" onClick={() => setAdding({ exercise_id: null, target: '', kind: 'e1rm' })}><Plus size={14} />New</Button>}>
      <Suggestions onPick={(exercise_id, target) => setAdding({ exercise_id, target: String(target), kind: 'e1rm' })} />
      <SectionTitle>Active</SectionTitle>
      {!active.length && <Empty icon={<Target size={28} />} title="No active goals" body="Set a target and we'll track it and project when you'll get there from your recent progress." />}
      <div className="space-y-2">{active.map((g) => <GoalCard key={g.id} g={g} owner={me!} />)}</div>

      {buddies.map((b) => {
        const bg = goals.filter((g) => g.user_id === b.id && !g.achieved_at)
        return bg.length ? (
          <div key={b.id}>
            <SectionTitle>{b.display_name.split(' ')[0]}'s goals</SectionTitle>
            <div className="space-y-2">{bg.map((g) => <GoalCard key={g.id} g={g} owner={b} readonly />)}</div>
          </div>
        ) : null
      })}

      {done.length > 0 && (
        <>
          <SectionTitle>Achieved 🏆</SectionTitle>
          <div className="space-y-2">{done.map((g) => <GoalCard key={g.id} g={g} owner={me!} />)}</div>
        </>
      )}
      {adding && <AddGoal initial={adding} onClose={() => setAdding(null)} />}
    </Screen>
  )
}

function useGoalProgress() {
  const { workouts, exById } = useStore()
  return (g: Goal, owner: Profile) => {
    const ws = workouts.filter((w) => w.user_id === owner.id)
    const ex = g.exercise_id ? exById[g.exercise_id] : null
    const current = g.kind === 'e1rm' && ex ? bestE1rm(ws, ex.id) : Number(owner.bodyweight_kg ?? 0)
    const start = Number(g.start_kg ?? current)
    const target = Number(g.target_kg)
    const span = target - start
    const pct = span === 0 ? 1 : (current - start) / span
    const reached = g.kind === 'e1rm' ? current >= target : (span <= 0 ? current <= target : current >= target)
    let eta: Date | null = null
    if (g.kind === 'e1rm' && ex && !reached) {
      const rate = e1rmTrendPerWeek(exerciseHistory(ws, ex.id))
      if (rate && rate > 0.05) eta = new Date(Date.now() + ((target - current) / rate) * 7 * 864e5)
    }
    return { ex, current, start, target, pct: Math.max(0, Math.min(1, pct)), reached, eta }
  }
}

function GoalCard({ g, owner, readonly }: { g: Goal; owner: Profile; readonly?: boolean }) {
  const { refresh } = useStore()
  const p = useGoalProgress()(g, owner)
  const late = g.deadline && p.eta && p.eta > new Date(g.deadline)
  const del = async () => { if (confirm('Delete this goal?')) { await supabase.from('goals').delete().eq('id', g.id); refresh() } }
  return (
    <Card>
      <div className="flex items-start gap-3">
        <div className={cx('rounded-xl p-2', g.achieved_at ? 'bg-gold/15 text-gold' : 'bg-accent/15 text-accent')}>{g.achieved_at ? <Trophy size={18} /> : <Target size={18} />}</div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{g.kind === 'e1rm' ? `${p.ex?.name.replace(/ \(.*\)/, '')} ${kg(p.target)} kg` : `Bodyweight ${kg(p.target)} kg`}</div>
          <div className="text-[12px] text-muted">{g.kind === 'e1rm' ? 'Estimated 1RM' : 'Bodyweight'}{g.deadline ? ` · by ${new Date(g.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</div>
        </div>
        {!readonly && <button onClick={del} className="p-1 text-dim" aria-label="Delete goal"><Trash2 size={16} /></button>}
      </div>
      <div className="mt-3"><Bar value={p.pct} max={1} color={readonly ? owner.color : undefined} /></div>
      <div className="num mt-1.5 flex justify-between text-[12px] text-muted">
        <span>Now {kg(p.current)} kg</span>
        <span>{Math.round(p.pct * 100)}%</span>
      </div>
      {!g.achieved_at && g.kind === 'e1rm' && (
        <div className={cx('mt-2 flex items-center gap-1.5 text-[12px]', late ? 'text-gold' : 'text-muted')}>
          <CalendarClock size={13} />
          {p.eta ? `At your current pace: ${p.eta.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}${late ? ' (behind your deadline)' : ''}` : 'Log a few more sessions to see a projected date.'}
        </div>
      )}
      {g.achieved_at && <div className="mt-2 text-[12px] text-gold">Achieved {new Date(g.achieved_at).toLocaleDateString()}</div>}
    </Card>
  )
}

function Suggestions({ onPick }: { onPick: (exerciseId: string, target: number) => void }) {
  const { me, myWorkouts, exercises, goals } = useStore()
  if (!me!.sex || !me!.bodyweight_kg) return null
  const list = exercises.filter((e) => e.big3).flatMap((e) => {
    const best = bestE1rm(myWorkouts, e.id)
    if (!best || goals.some((g) => g.user_id === me!.id && g.exercise_id === e.id && !g.achieved_at)) return []
    const std = standardFor(e.big3!, best, Number(me!.bodyweight_kg), me!.sex!, ageFromBirthYear(me!.birth_year))
    if (!std.nextTier) return []
    const target = Math.ceil(std.nextTierKg! / 2.5) * 2.5
    return [{ e, target, tier: std.nextTier, gap: target - best }]
  })
  if (!list.length) return null
  return (
    <>
      <SectionTitle action={<span className="flex items-center gap-1 text-[12px] text-accent"><Sparkles size={13} />Suggested</span>}>Next milestones</SectionTitle>
      <div className="space-y-2">
        {list.map(({ e, target, tier, gap }) => (
          <Card key={e.id} onClick={() => onPick(e.id, target)} className="flex items-center gap-3 py-3">
            <div className="flex-1">
              <div className="font-semibold">{e.name.replace(/ \(.*\)/, '')} {kg(target)} kg</div>
              <div className="text-[12px] text-muted">Reach {tier} level · +{kg(gap, 1)} kg to go</div>
            </div>
            <Pill>{tier}</Pill>
            <Plus size={18} className="text-accent" />
          </Card>
        ))}
      </div>
    </>
  )
}

function AddGoal({ initial, onClose }: { initial: { exercise_id: string | null; target: string; kind: Goal['kind'] }; onClose: () => void }) {
  const { exercises, myWorkouts, me, refresh } = useStore()
  const [kind, setKind] = useState<Goal['kind']>(initial.kind)
  const [exId, setExId] = useState(initial.exercise_id ?? exercises.find((e) => e.big3 === 'bench')?.id ?? '')
  const [target, setTarget] = useState(initial.target)
  const [deadline, setDeadline] = useState('')
  const used = exercises.filter((e) => e.big3 || myWorkouts.some((w) => w.workout_sets.some((s) => s.exercise_id === e.id)))
  const current = kind === 'e1rm' ? bestE1rm(myWorkouts, exId) : Number(me!.bodyweight_kg ?? 0)
  const save = async () => {
    const { error } = await supabase.from('goals').insert({ kind, exercise_id: kind === 'e1rm' ? exId : null, target_kg: parseFloat(target), start_kg: current || 0, deadline: deadline || null })
    if (error) return alert(error.message)
    await refresh(); onClose()
  }
  return (
    <Sheet open onClose={onClose} title="New goal">
      <div className="space-y-4">
        <Segmented value={kind} onChange={setKind} options={[{ value: 'e1rm', label: 'Lift' }, { value: 'bodyweight', label: 'Bodyweight' }]} />
        {kind === 'e1rm' && (
          <Field label="Exercise">
            <select value={exId} onChange={(e) => setExId(e.target.value)} className="h-12 w-full rounded-2xl bg-surface-2 px-4 text-[16px] outline-none">
              {used.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </Field>
        )}
        <Field label={kind === 'e1rm' ? 'Target estimated 1RM (kg)' : 'Target bodyweight (kg)'} hint={current ? `Current: ${kg(current, 1)} kg` : undefined}>
          <Input type="number" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="100" />
        </Field>
        <Field label="Deadline (optional)"><Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
        <Button size="lg" block disabled={!parseFloat(target) || (kind === 'e1rm' && !exId)} onClick={save}>Create goal</Button>
      </div>
    </Sheet>
  )
}
