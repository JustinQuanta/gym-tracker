import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Minus, Plus, Trash2, ArrowUp } from 'lucide-react'
import { useStore } from '../lib/store'
import { supabase } from '../lib/supabase'
import { Button, Card, Input, Screen } from '../components/ui'
import ExercisePicker from '../components/ExercisePicker'
import type { RoutineItem } from '../lib/types'

export default function RoutineEditor() {
  const { id } = useParams()
  const { routines, exById, refresh, me } = useStore()
  const nav = useNavigate()
  const existing = routines.find((r) => r.id === id && r.user_id === me!.id)
  const [name, setName] = useState(existing?.name ?? 'New routine')
  const [items, setItems] = useState<RoutineItem[]>(existing?.items ?? [])
  const [picker, setPicker] = useState(false)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setBusy(true)
    const row = { name: name.trim() || 'Routine', items, updated_at: new Date().toISOString() }
    const { error } = existing
      ? await supabase.from('routines').update(row).eq('id', existing.id)
      : await supabase.from('routines').insert({ ...row, position: routines.length })
    setBusy(false)
    if (error) return alert(error.message)
    await refresh(); nav(-1)
  }
  const del = async () => {
    if (!existing || !confirm('Delete this routine?')) return
    await supabase.from('routines').delete().eq('id', existing.id)
    await refresh(); nav(-1)
  }
  const set = (_i: number, fn: (x: RoutineItem[]) => void) => setItems((xs) => { const c = structuredClone(xs); fn(c); return c })

  return (
    <Screen title={existing ? 'Edit routine' : 'New routine'} back large={false} right={<Button size="sm" onClick={save} disabled={busy}>Save</Button>}>
      <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-2 text-[20px] font-bold" />
      <div className="mt-4 space-y-2">
        {items.map((it, i) => (
          <Card key={`${it.exercise_id}-${i}`} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{exById[it.exercise_id]?.name ?? 'Exercise'}</div>
              <div className="text-[12px] text-muted">{it.sets} working set{it.sets > 1 ? 's' : ''}</div>
            </div>
            <button aria-label="Fewer sets" onClick={() => set(i, (x) => { x[i].sets = Math.max(1, x[i].sets - 1) })} className="press rounded-full bg-surface-2 p-1.5"><Minus size={16} /></button>
            <div className="num w-5 text-center font-bold">{it.sets}</div>
            <button aria-label="More sets" onClick={() => set(i, (x) => { x[i].sets = Math.min(10, x[i].sets + 1) })} className="press rounded-full bg-surface-2 p-1.5"><Plus size={16} /></button>
            <button aria-label="Move up" disabled={i === 0} onClick={() => set(i, (x) => { const [a] = x.splice(i, 1); x.splice(i - 1, 0, a) })} className="press p-1 text-muted disabled:opacity-30"><ArrowUp size={16} /></button>
            <button aria-label="Remove" onClick={() => set(i, (x) => { x.splice(i, 1) })} className="press p-1 text-danger"><Trash2 size={16} /></button>
          </Card>
        ))}
      </div>
      <Button variant="secondary" block size="lg" className="mt-4" onClick={() => setPicker(true)}><Plus size={18} />Add exercises</Button>
      {existing && <Button variant="danger" block className="mt-8" onClick={del}><Trash2 size={16} />Delete routine</Button>}
      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={(ids) => setItems((x) => [...x, ...ids.map((id) => ({ exercise_id: id, sets: 3 }))])} />
    </Screen>
  )
}
