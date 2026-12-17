import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, ClipboardList, Copy, Info, Plus } from 'lucide-react'
import { useStore } from '../lib/store'
import { supabase } from '../lib/supabase'
import { ROUTINE_TEMPLATES } from '../lib/workout'
import { Avatar, Button, Card, Empty, Screen, SectionTitle } from '../components/ui'
import type { Routine, RoutineItem } from '../lib/types'

/** Plan workouts ahead of time. Nothing here is timed: the clock only starts from "Start workout". */
export default function Templates() {
  const { routines, me, buddies, profiles, exercises, exById, refresh } = useStore()
  const nav = useNavigate()
  const [busy, setBusy] = useState<string | null>(null)
  const mine = routines.filter((r) => r.user_id === me!.id).sort((a, b) => a.position - b.position)
  const crew = routines.filter((r) => r.user_id !== me!.id && buddies.some((b) => b.id === r.user_id))
  const suggested = ROUTINE_TEMPLATES.filter((t) => !mine.some((r) => r.name === t.name))

  const summary = (items: RoutineItem[]) => {
    const names = items.map((i) => exById[i.exercise_id]?.name.replace(/ \(.*\)/, '')).filter(Boolean)
    const sets = items.reduce((a, i) => a + i.sets, 0)
    return names.length ? `${names.length} exercise${names.length > 1 ? 's' : ''} · ${sets} sets · ${names.join(', ')}` : 'No exercises yet'
  }

  const add = async (key: string, name: string, items: RoutineItem[]) => {
    setBusy(key)
    const taken = new Set(mine.map((r) => r.name))
    let n = name, i = 2
    while (taken.has(n)) n = `${name} ${i++}`
    const { data, error } = await supabase.from('routines').insert({ name: n, items, position: mine.length }).select('id').single()
    await refresh()
    setBusy(null)
    if (error) return alert(error.message)
    nav(`/templates/${data.id}`)
  }
  const addSuggested = (t: (typeof ROUTINE_TEMPLATES)[number]) => {
    const byName = Object.fromEntries(exercises.map((e) => [e.name, e.id]))
    return add(t.name, t.name, t.items.filter((x) => byName[x.name]).map((x) => ({ exercise_id: byName[x.name], sets: x.sets })))
  }
  const copy = (r: Routine) => add(r.id, r.name, r.items.filter((x) => exById[x.exercise_id]))

  return (
    <Screen title="Templates" back right={<Button size="sm" onClick={() => nav('/templates/new')}><Plus size={14} />New</Button>}>
      <div className="mb-4 flex gap-2 rounded-2xl bg-surface px-4 py-3 text-[13px] text-muted">
        <Info size={16} className="mt-0.5 shrink-0 text-accent" />
        <span>A template is a plan: which exercises, in what order, how many sets. Set them up here any time. <b className="text-ink">Nothing is timed here.</b> The workout clock only starts when you tap <b className="text-ink">Start workout</b>. You can make as many as you like.</span>
      </div>

      <SectionTitle>My templates</SectionTitle>
      {mine.length ? (
        <div className="space-y-2">
          {mine.map((r) => (
            <Card key={r.id} onClick={() => nav(`/templates/${r.id}`)} className="flex items-center gap-3 py-3.5">
              <div className="rounded-xl bg-accent/15 p-2 text-accent"><ClipboardList size={18} /></div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{r.name}</div>
                <div className="truncate text-[13px] text-muted">{summary(r.items)}</div>
              </div>
              <ChevronRight size={18} className="shrink-0 text-dim" />
            </Card>
          ))}
        </div>
      ) : (
        <Empty icon={<ClipboardList size={28} />} title="No templates yet" body="Tap New to build one, or add a suggested template below and tweak it." />
      )}
      <Button variant="secondary" block className="mt-2" onClick={() => nav('/templates/new')}><Plus size={16} />New template</Button>

      {suggested.length > 0 && (
        <>
          <SectionTitle>Suggested</SectionTitle>
          <div className="space-y-2">
            {suggested.map((t) => (
              <Card key={t.name} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{t.name}</div>
                  <div className="truncate text-[13px] text-muted">{t.items.map((x) => x.name.replace(/ \(.*\)/, '')).join(', ')}</div>
                </div>
                <Button size="sm" variant="secondary" disabled={busy === t.name} onClick={() => addSuggested(t)}><Plus size={14} />Add</Button>
              </Card>
            ))}
          </div>
        </>
      )}

      {crew.length > 0 && (
        <>
          <SectionTitle>From your crew</SectionTitle>
          <div className="space-y-2">
            {crew.map((r) => {
              const p = profiles[r.user_id]
              return (
                <Card key={r.id} className="flex items-center gap-3 py-3">
                  <Avatar name={p?.display_name ?? '?'} color={p?.color ?? '#888'} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{r.name} <span className="text-[12px] font-normal text-muted">· {p?.display_name.split(' ')[0]}</span></div>
                    <div className="truncate text-[13px] text-muted">{summary(r.items)}</div>
                  </div>
                  <Button size="sm" variant="secondary" disabled={busy === r.id} onClick={() => copy(r)}><Copy size={14} />Copy</Button>
                </Card>
              )
            })}
          </div>
        </>
      )}
    </Screen>
  )
}
