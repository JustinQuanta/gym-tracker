import { useEffect, useRef, useState } from 'react'
import { Target, Trophy, Plus, Trash2, Sparkles, CalendarClock, ChevronRight } from 'lucide-react'
import { useStore } from '../lib/store'
import { Bar, Button, Card, Empty, Field, Input, Pill, Screen, SectionTitle, Segmented, Sheet } from '../components/ui'
import { bestE1rm } from '../lib/stats'
import ExercisePicker from '../components/ExercisePicker'
import { DeadlineField } from '../components/Pickers'
import { fmtGoalValue, goalCurrent, goalKindFor, goalMetricLabel, goalProgress, goalTitle, repUnit } from '../lib/goals'
import { ageFromBirthYear, standardFor } from '../lib/strength'
import { perDumbbell } from '../lib/progression'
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
    const ex = g.exercise_id ? exById[g.exercise_id] ?? null : null
    return { ex, ...goalProgress(g, workouts.filter((w) => w.user_id === owner.id), ex, owner.bodyweight_kg) }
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
          <div className="font-semibold">{goalTitle(g, p.ex)}</div>
          <div className="text-[12px] text-muted">{goalMetricLabel(g.kind, p.ex)}{g.deadline ? ` · by ${new Date(g.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</div>
        </div>
        {!readonly && <button onClick={del} className="p-1 text-dim" aria-label="Delete goal"><Trash2 size={16} /></button>}
      </div>
      <div className="mt-3"><Bar value={p.pct} max={1} color={readonly ? owner.color : undefined} /></div>
      <div className="num mt-1.5 flex justify-between text-[12px] text-muted">
        <span>Now {fmtGoalValue(g.kind, p.current, p.ex)}</span>
        <span>{Math.round(p.pct * 100)}%</span>
      </div>
      {!g.achieved_at && g.kind !== 'bodyweight' && (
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

type Mode = 'lift' | 'bodyweight'

function AddGoal({ initial, onClose }: { initial: { exercise_id: string | null; target: string; kind: Goal['kind'] }; onClose: () => void }) {
  const { exercises, exById, myWorkouts, me, refresh } = useStore()
  const [mode, setMode] = useState<Mode>(initial.kind === 'bodyweight' ? 'bodyweight' : 'lift')
  const [exId, setExId] = useState(initial.exercise_id ?? exercises.find((e) => e.big3 === 'bench')?.id ?? '')
  const [picking, setPicking] = useState(false)
  const [target, setTarget] = useState(initial.target)
  const [deadline, setDeadline] = useState('')
  const ex = exById[exId] ?? null
  const kind: Goal['kind'] = mode === 'bodyweight' ? 'bodyweight' : goalKindFor(ex)
  const current = goalCurrent(kind, myWorkouts, ex, me!.bodyweight_kg)
  const save = async () => {
    const { error } = await supabase.from('goals').insert({ kind, exercise_id: kind === 'bodyweight' ? null : exId, target_kg: parseFloat(target), start_kg: current || 0, deadline: deadline || null })
    if (error) return alert(error.message)
    await refresh(); onClose()
  }
  const label = kind === 'bodyweight' ? 'Target bodyweight (kg)' : kind === 'reps' ? (repUnit(ex) === 'sec' ? 'Target hold (seconds)' : 'Target reps in one set') : perDumbbell(ex) ? 'Target estimated 1RM (kg per dumbbell)' : 'Target estimated 1RM (kg)'
  return (
    <Sheet open onClose={onClose} title="New goal">
      <div className="space-y-4">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'lift', label: 'Exercise' }, { value: 'bodyweight', label: 'Bodyweight' }]} />
        {mode === 'lift' && (
          <Field label="Exercise">
            <button type="button" onClick={() => setPicking(true)} className="press flex h-12 w-full items-center gap-2 rounded-2xl bg-surface-2 px-4 text-left text-[16px]">
              <span className="min-w-0 flex-1 truncate">{ex ? ex.name : 'Choose an exercise'}</span>
              {ex && <span className="shrink-0 text-[12px] capitalize text-muted">{ex.muscle_group}</span>}
              <ChevronRight size={18} className="shrink-0 text-dim" />
            </button>
          </Field>
        )}
        <Field label={label} hint={kind === 'reps' ? (current ? `Best so far: ${fmtGoalValue(kind, current, ex)}` : `Tracks your best single set of ${ex?.name.replace(/ \(.*\)/, '')}.`) : kind === 'e1rm' && !current ? 'Estimated from your best set, so you never need to test a true max.' : current ? `Current: ${kg(current, 1)} kg` : undefined}>
          <Input type="number" inputMode={kind === 'reps' ? 'numeric' : 'decimal'} value={target} onChange={(e) => setTarget(e.target.value)} placeholder={kind === 'reps' ? '15' : '100'} />
        </Field>
        <Field group label="Deadline (optional)"><DeadlineField value={deadline} onChange={setDeadline} /></Field>
        <Button size="lg" block disabled={!parseFloat(target) || (mode === 'lift' && !exId)} onClick={save}>Create goal</Button>
      </div>
      <ExercisePicker open={picking} multi={false} title="Choose exercise" onClose={() => setPicking(false)} onPick={([id]) => { if (id !== exId) setTarget(''); setExId(id) }} />
    </Sheet>
  )
}
