import { useMemo, useState } from 'react'
import { Search, Check, Plus } from 'lucide-react'
import { useStore } from '../lib/store'
import { supabase } from '../lib/supabase'
import { Button, Field, Input, Sheet } from './ui'
import { cx } from '../lib/util'
import type { Exercise } from '../lib/types'

const GROUPS = ['All', 'Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Glutes', 'Core', 'Full Body']
const EQUIP: Exercise['equipment'][] = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'other']

export default function ExercisePicker({ open, onClose, onPick, multi = true, title = 'Add exercise' }: { open: boolean; onClose: () => void; onPick: (ids: string[]) => void; multi?: boolean; title?: string }) {
  const { exercises, myWorkouts, refresh, me } = useStore()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('All')
  const [sel, setSel] = useState<string[]>([])
  const [creating, setCreating] = useState(false)

  // Most-used first, then alphabetical.
  const usage = useMemo(() => {
    const m: Record<string, number> = {}
    for (const w of myWorkouts) for (const id of new Set(w.workout_sets.map((s) => s.exercise_id))) m[id] = (m[id] ?? 0) + 1
    return m
  }, [myWorkouts])

  const list = exercises
    .filter((e) => (group === 'All' || e.muscle_group === group) && e.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0) || Number(!!b.big3) - Number(!!a.big3) || a.name.localeCompare(b.name))

  const toggle = (id: string) => {
    if (!multi) { onPick([id]); close(); return }
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  }
  const close = () => { setSel([]); setQ(''); onClose() }

  return (
    <Sheet open={open} onClose={close} title={title} full>
      <div className="sticky top-0 z-10 -mx-5 bg-surface px-5 pb-2">
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-dim" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercises" className="pl-11" />
        </div>
        <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
          {GROUPS.map((g) => (
            <button key={g} onClick={() => setGroup(g)} className={cx('h-8 shrink-0 rounded-full px-3.5 text-[13px] font-semibold', group === g ? 'bg-ink text-bg' : 'bg-surface-2 text-muted')}>{g}</button>
          ))}
        </div>
      </div>
      <div className="mt-1">
        {list.map((e) => (
          <button key={e.id} onClick={() => toggle(e.id)} className="flex w-full items-center gap-3 border-b border-line/60 py-3 text-left">
            <div className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[13px] font-bold', e.big3 ? 'bg-accent/15 text-accent' : 'bg-surface-2 text-muted')}>
              {e.name.split(' ').slice(0, 2).map((w) => w[0]).join('')}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{e.name}</div>
              <div className="text-[12px] capitalize text-muted">{e.muscle_group} · {e.equipment}{usage[e.id] ? ` · ${usage[e.id]}×` : ''}{e.created_by === me?.id ? ' · custom' : ''}</div>
            </div>
            {sel.includes(e.id) && <div className="rounded-full bg-accent p-1 text-accent-ink"><Check size={14} strokeWidth={3} /></div>}
          </button>
        ))}
        <button onClick={() => setCreating(true)} className="flex w-full items-center gap-3 py-4 text-left text-accent"><Plus size={20} />Create “{q || 'custom exercise'}”</button>
      </div>
      {sel.length > 0 && (
        <div className="sticky bottom-0 -mx-5 bg-surface px-5 pt-2">
          <Button size="lg" block onClick={() => { onPick(sel); close() }}>Add {sel.length} exercise{sel.length > 1 ? 's' : ''}</Button>
        </div>
      )}
      {creating && <CreateExercise open={creating} initialName={q} onClose={() => setCreating(false)} onCreated={async (id) => { await refresh(); setCreating(false); toggle(id) }} />}
    </Sheet>
  )
}

function CreateExercise({ open, initialName, onClose, onCreated }: { open: boolean; initialName: string; onClose: () => void; onCreated: (id: string) => void }) {
  const { me } = useStore()
  const [name, setName] = useState(initialName)
  const [group, setGroup] = useState('Chest')
  const [equip, setEquip] = useState<Exercise['equipment']>('dumbbell')
  const [err, setErr] = useState('')
  const save = async () => {
    const { data, error } = await supabase.from('exercises').insert({
      name: name.trim(), muscle_group: group, equipment: equip, created_by: me!.id,
      increment_kg: equip === 'barbell' ? 2.5 : equip === 'dumbbell' ? 2 : 5, rep_min: 8, rep_max: 12,
    }).select('id').single()
    if (error) return setErr(error.message)
    onCreated(data.id)
  }
  return (
    <Sheet open={open} onClose={onClose} title="New exercise">
      <div className="space-y-4">
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Incline Hammer Curl" autoFocus /></Field>
        <Field group label="Muscle group">
          <div className="flex flex-wrap gap-2">{GROUPS.slice(1).map((g) => <button key={g} onClick={() => setGroup(g)} className={cx('h-8 rounded-full px-3 text-[13px] font-semibold', group === g ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-muted')}>{g}</button>)}</div>
        </Field>
        <Field group label="Equipment">
          <div className="flex flex-wrap gap-2">{EQUIP.map((g) => <button key={g} onClick={() => setEquip(g)} className={cx('h-8 rounded-full px-3 text-[13px] font-semibold capitalize', equip === g ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-muted')}>{g}</button>)}</div>
        </Field>
        {err && <div className="text-[13px] text-danger">{err}</div>}
        <Button size="lg" block disabled={!name.trim()} onClick={save}>Create exercise</Button>
      </div>
    </Sheet>
  )
}
