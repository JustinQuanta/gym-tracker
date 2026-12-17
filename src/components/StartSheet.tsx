import { useNavigate } from 'react-router-dom'
import { ChevronRight, Dumbbell, Pencil, Plus } from 'lucide-react'
import { useStore, activeWorkout } from '../lib/store'
import { newDraft, ROUTINE_TEMPLATES } from '../lib/workout'
import { supabase } from '../lib/supabase'
import { Sheet } from './ui'
import type { Routine } from '../lib/types'

export default function StartSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { routines, me, exById, exercises, workouts, refresh } = useStore()
  const nav = useNavigate()
  const mine = routines.filter((r) => r.user_id === me!.id)

  const start = (routine?: Routine) => {
    activeWorkout.set(newDraft({ routine, exById, workouts, me: me! }))
    onClose()
    nav('/workout')
  }

  const addTemplate = async (t: (typeof ROUTINE_TEMPLATES)[number]) => {
    const byName = Object.fromEntries(exercises.map((e) => [e.name, e.id]))
    const items = t.items.filter((i) => byName[i.name]).map((i) => ({ exercise_id: byName[i.name], sets: i.sets }))
    await supabase.from('routines').insert({ name: t.name, items, position: mine.length })
    await refresh()
  }

  const missing = ROUTINE_TEMPLATES.filter((t) => !mine.some((r) => r.name === t.name))

  return (
    <Sheet open={open} onClose={onClose} title="Start workout">
      <button onClick={() => start()} className="press mb-4 flex w-full items-center gap-3 rounded-2xl bg-accent px-4 py-4 text-left text-accent-ink">
        <Plus size={22} strokeWidth={2.75} />
        <div className="flex-1">
          <div className="text-[16px] font-bold">Empty workout</div>
          <div className="text-[13px] opacity-70">Add exercises as you go</div>
        </div>
      </button>

      {mine.length > 0 && <div className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wider text-muted">My routines</div>}
      <div className="space-y-2">
        {mine.map((r) => (
          <div key={r.id} className="flex items-center gap-2 rounded-2xl bg-surface-2 pr-2">
            <button onClick={() => start(r)} className="press flex flex-1 items-center gap-3 px-4 py-3.5 text-left">
              <div className="rounded-xl bg-surface-3 p-2 text-accent"><Dumbbell size={18} /></div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{r.name}</div>
                <div className="truncate text-[13px] text-muted">{r.items.map((i) => exById[i.exercise_id]?.name.replace(/ \(.*\)/, '')).filter(Boolean).join(' · ') || 'No exercises yet'}</div>
              </div>
              <ChevronRight size={18} className="text-dim" />
            </button>
            <button aria-label="Edit routine" onClick={() => { onClose(); nav(`/routines/${r.id}`) }} className="press rounded-full p-2 text-muted"><Pencil size={16} /></button>
          </div>
        ))}
      </div>
      <button onClick={() => { onClose(); nav('/routines/new') }} className="press mt-2 w-full rounded-2xl border border-dashed border-line py-3 text-[14px] font-semibold text-muted">+ New routine</button>

      {missing.length > 0 && (
        <>
          <div className="mb-2 mt-6 px-1 text-[13px] font-semibold uppercase tracking-wider text-muted">Add a template</div>
          <div className="space-y-2">
            {missing.map((t) => (
              <button key={t.name} onClick={() => addTemplate(t)} className="press flex w-full items-center gap-3 rounded-2xl border border-line px-4 py-3 text-left">
                <div className="flex-1">
                  <div className="font-semibold">{t.name}</div>
                  <div className="truncate text-[13px] text-muted">{t.items.map((i) => i.name.replace(/ \(.*\)/, '')).join(' · ')}</div>
                </div>
                <Plus size={18} className="text-accent" />
              </button>
            ))}
          </div>
        </>
      )}
    </Sheet>
  )
}
