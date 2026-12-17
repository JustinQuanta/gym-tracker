import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Globe2, Scale, Search } from 'lucide-react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts'
import { useStore } from '../lib/store'
import { Button, Card, Input, Pill, Screen, SectionTitle, Sheet } from '../components/ui'
import { TierLadder } from '../components/StandardCard'
import { bestE1rm, exerciseHistory } from '../lib/stats'
import { ageFromBirthYear, dots, dotsLabel, standardFor } from '../lib/strength'
import { supabase } from '../lib/supabase'
import { kg, shortDate } from '../lib/util'
import type { Big3 } from '../lib/types'

const LIFTS: { key: Big3; label: string }[] = [
  { key: 'squat', label: 'Squat' }, { key: 'bench', label: 'Bench Press' }, { key: 'deadlift', label: 'Deadlift' },
]

export default function Progress() {
  const { me, myWorkouts, exercises, exById, bodyweights, buddies, workouts } = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [bwOpen, setBwOpen] = useState(false)
  const bw = Number(me!.bodyweight_kg)
  const age = ageFromBirthYear(me!.birth_year)
  const buddy = buddies[0]

  const lifts = LIFTS.map((l) => {
    const ex = exercises.find((e) => e.big3 === l.key)
    const best = ex ? bestE1rm(myWorkouts, ex.id) : 0
    const buddyBest = ex && buddy ? bestE1rm(workouts.filter((w) => w.user_id === buddy.id), ex.id) : 0
    return { ...l, ex, best, buddyBest, std: standardFor(l.key, best, bw, me!.sex!, age) }
  })
  const total = lifts.reduce((a, l) => a + l.best, 0)
  const score = total && lifts.every((l) => l.best) ? dots(total, bw, me!.sex!) : 0

  const done = useMemo(() => {
    const ids = new Set(myWorkouts.flatMap((w) => w.workout_sets.map((s) => s.exercise_id)))
    return [...ids].map((id) => exById[id]).filter(Boolean).filter((e) => e.name.toLowerCase().includes(q.toLowerCase()))
      .map((e) => { const h = exerciseHistory(myWorkouts, e.id); return { e, sessions: h.length, best: Math.max(0, ...h.map((x) => x.bestE1rm)), last: h[0]?.date } })
      .sort((a, b) => (b.last ?? '').localeCompare(a.last ?? ''))
  }, [myWorkouts, exById, q])

  const myBw = bodyweights.filter((b) => b.user_id === me!.id)

  return (
    <Screen title="Progress">
      <Card>
        <div className="flex items-center gap-2 text-[13px] font-semibold text-muted"><Globe2 size={15} />How you compare</div>
        <div className="mt-2 flex items-end justify-between">
          <div>
            <div className="num text-[34px] font-bold leading-none">{total ? kg(total, 0) : '–'}<span className="text-[15px] text-muted"> kg</span></div>
            <div className="text-[13px] text-muted">Big 3 total (estimated 1RMs)</div>
          </div>
          {score > 0 && (
            <div className="text-right">
              <div className="num text-[24px] font-bold text-accent leading-none">{Math.round(score)}</div>
              <div className="text-[12px] text-muted">DOTS · {dotsLabel(score)}</div>
            </div>
          )}
        </div>
        <div className="mt-1 text-[12px] text-dim">At {kg(bw)} kg bodyweight{age ? `, age ${age}` : ''}. DOTS is the score powerlifting uses to compare lifters of different sizes.</div>
      </Card>

      {lifts.map((l) => (
        <Card key={l.key} className="mt-3" onClick={() => l.ex && nav(`/progress/${l.ex.id}`)}>
          <div className="flex items-center justify-between">
            <div className="text-[16px] font-semibold">{l.label}</div>
            {l.best > 0 ? <Pill>{l.std.tier}</Pill> : <span className="text-[13px] text-muted">Log it to get ranked</span>}
          </div>
          {l.best > 0 && (
            <>
              <div className="mt-1 flex items-baseline gap-2">
                <div className="num text-[26px] font-bold">{kg(l.best, 1)}<span className="text-[14px] text-muted"> kg e1RM</span></div>
                <div className="num text-[13px] text-muted">{l.std.ratio.toFixed(2)}× BW</div>
              </div>
              <div className="text-[14px]">Stronger than <b className="text-accent">{Math.round(l.std.percentile)}%</b> of gym-goers your size</div>
              <TierLadder std={l.std} oneRm={l.best} buddy={buddy && l.buddyBest ? { oneRm: l.buddyBest, color: buddy.color, name: buddy.display_name } : undefined} />
              <div className="mt-1 flex justify-between text-[12px] text-muted">
                <span>{l.std.nextTier ? `${l.std.nextTier}: ${kg(l.std.nextTierKg!, 0)} kg (+${kg(l.std.nextTierKg! - l.best, 0)})` : 'Top tier reached 👑'}</span>
                <span>Top 10% powerlifter: {kg(l.std.competitionP90Kg, 0)} kg</span>
              </div>
            </>
          )}
        </Card>
      ))}
      <div className="mt-2 px-1 text-[11px] leading-snug text-dim">
        Gym standards use bodyweight-ratio tiers like StrengthLevel.com's (Beginner ≈ stronger than 5% of lifters, Novice 20%, Intermediate 50%, Advanced 80%, Elite 95%), age-adjusted after 40. Powerlifter figure: 90th percentile of 809,986 raw, drug-tested meet entries (Normative data for the squat, bench press and deadlift, 2024). All figures are estimates.
      </div>

      <SectionTitle action={<Button size="sm" variant="secondary" onClick={() => setBwOpen(true)}><Scale size={14} />Log</Button>}>Bodyweight</SectionTitle>
      <Card>
        {myBw.length >= 2 ? (
          <div className="h-36">
            <ResponsiveContainer>
              <LineChart data={myBw.map((b) => ({ d: shortDate(b.measured_on), v: Number(b.weight_kg) }))} margin={{ left: -20, right: 8, top: 8 }}>
                <XAxis dataKey="d" tick={{ fill: '#5b616b', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fill: '#5b616b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: '#1b1e24', border: 'none', borderRadius: 12 }} labelStyle={{ color: '#8a919c' }} />
                <Line dataKey="v" name="kg" stroke="var(--color-accent)" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : <div className="text-[14px] text-muted">Current: <b className="text-ink">{kg(bw)} kg</b>. Log your weight regularly to see the trend here.</div>}
      </Card>

      <SectionTitle>All exercises</SectionTitle>
      <div className="relative mb-2">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-dim" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="pl-11" />
      </div>
      <Card className="p-0">
        {done.length === 0 && <div className="p-4 text-[14px] text-muted">Exercises you log will appear here.</div>}
        {done.map(({ e, sessions, best }) => (
          <button key={e.id} onClick={() => nav(`/progress/${e.id}`)} className="flex w-full items-center gap-3 border-b border-line/60 px-4 py-3 text-left last:border-0">
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{e.name}</div>
              <div className="text-[12px] text-muted">{sessions} session{sessions > 1 ? 's' : ''}</div>
            </div>
            {best > 0 && <div className="num text-[14px] text-muted">{kg(best, 0)} kg</div>}
            <ChevronRight size={18} className="text-dim" />
          </button>
        ))}
      </Card>
      <BodyweightSheet open={bwOpen} onClose={() => setBwOpen(false)} />
    </Screen>
  )
}

function BodyweightSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, updateProfile, refresh } = useStore()
  const [v, setV] = useState(String(me!.bodyweight_kg ?? ''))
  const save = async () => {
    const w = parseFloat(v)
    if (!w) return
    const today = new Date().toLocaleDateString('en-CA')
    await supabase.from('bodyweights').upsert({ user_id: me!.id, measured_on: today, weight_kg: w }, { onConflict: 'user_id,measured_on' })
    await updateProfile({ bodyweight_kg: w })
    await refresh(); onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Log bodyweight">
      <Input type="number" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} className="num text-center text-[28px] font-bold" />
      <Button size="lg" block className="mt-4" onClick={save}>Save</Button>
    </Sheet>
  )
}
