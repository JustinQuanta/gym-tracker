import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ClipboardList, Pencil, Play, Plus, Settings2, Sparkles } from 'lucide-react'
import { useStore, activeWorkout } from '../lib/store'
import { newDraft } from '../lib/workout'
import { exerciseHistory } from '../lib/stats'
import { recommend, settingsFor } from '../lib/progression'
import { Button, Sheet } from './ui'
import type { Routine } from '../lib/types'

/**
 * Starting a workout only. Templates are built and edited on the Templates page, so the clock never runs
 * while you're planning. Picking a template shows a preview first; the clock starts on "Start workout".
 */
export default function StartSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { routines, me, exById, workouts, myWorkouts } = useStore()
  const nav = useNavigate()
  const [preview, setPreview] = useState<Routine | null>(null)
  const mine = routines.filter((r) => r.user_id === me!.id).sort((a, b) => a.position - b.position)

  const close = () => { setPreview(null); onClose() }
  const start = (routine?: Routine) => {
    activeWorkout.set(newDraft({ routine, exById, workouts, me: me! }))
    close()
    nav('/workout')
  }
  const go = (path: string) => { close(); nav(path) }

  if (preview) {
    const items = preview.items.filter((i) => exById[i.exercise_id])
    const sets = items.reduce((a, i) => a + i.sets, 0)
    return (
      <Sheet open={open} onClose={close} title={preview.name}>
        <button onClick={() => setPreview(null)} className="mb-3 flex items-center text-[14px] font-semibold text-accent"><ChevronLeft size={18} />All templates</button>
        <div className="mb-3 text-[13px] text-muted">{items.length} exercise{items.length === 1 ? '' : 's'} · {sets} working sets</div>
        <div className="space-y-1.5">
          {items.map((it, i) => {
            const ex = exById[it.exercise_id]
            const rec = recommend(exerciseHistory(myWorkouts, ex.id), settingsFor(ex, me!.exercise_prefs?.[ex.id]))
            return (
              <div key={i} className="flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3">
                <div className="num w-5 text-center text-[13px] font-bold text-dim">{i + 1}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{ex.name}</div>
                  <div className="flex items-start gap-1 text-[12px] leading-snug text-accent"><Sparkles size={11} className="mt-0.5 shrink-0" />{rec.headline}</div>
                </div>
                <div className="num shrink-0 text-[13px] text-muted">{it.sets} set{it.sets === 1 ? '' : 's'}</div>
              </div>
            )
          })}
          {!items.length && <div className="rounded-2xl bg-surface-2 px-4 py-6 text-center text-[14px] text-muted">This template has no exercises yet.</div>}
        </div>
        <Button size="lg" block className="mt-5" onClick={() => start(preview)}><Play size={18} fill="currentColor" />Start workout</Button>
        <div className="mt-2 text-center text-[12px] text-dim">The workout clock starts when you tap Start.</div>
        <Button variant="ghost" block className="mt-2" onClick={() => go(`/templates/${preview.id}`)}><Pencil size={15} />Edit template</Button>
      </Sheet>
    )
  }

  return (
    <Sheet open={open} onClose={close} title="Start a workout">
      <div className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wider text-muted">From a template</div>
      {mine.length ? (
        <div className="space-y-2">
          {mine.map((r) => (
            <button key={r.id} onClick={() => setPreview(r)} className="press flex w-full items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3.5 text-left">
              <div className="rounded-xl bg-surface-3 p-2 text-accent"><ClipboardList size={18} /></div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{r.name}</div>
                <div className="truncate text-[13px] text-muted">{r.items.map((i) => exById[i.exercise_id]?.name.replace(/ \(.*\)/, '')).filter(Boolean).join(' · ') || 'No exercises yet'}</div>
              </div>
              <ChevronRight size={18} className="text-dim" />
            </button>
          ))}
        </div>
      ) : (
        <button onClick={() => go('/templates')} className="press flex w-full items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-4 text-left">
          <Plus size={20} className="text-accent" />
          <div className="flex-1">
            <div className="font-semibold">Set up your first template</div>
            <div className="text-[13px] text-muted">Plan your exercises first. No clock running.</div>
          </div>
        </button>
      )}

      <div className="mb-2 mt-5 px-1 text-[13px] font-semibold uppercase tracking-wider text-muted">Or</div>
      <button onClick={() => start()} className="press flex w-full items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3.5 text-left">
        <div className="rounded-xl bg-surface-3 p-2 text-accent"><Play size={18} /></div>
        <div className="flex-1">
          <div className="font-semibold">Empty workout</div>
          <div className="text-[13px] text-muted">Starts the clock now. Add exercises as you go.</div>
        </div>
      </button>

      <Button variant="ghost" block className="mt-4" onClick={() => go('/templates')}><Settings2 size={16} />Manage templates</Button>
    </Sheet>
  )
}
