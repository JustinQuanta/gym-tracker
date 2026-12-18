import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Sparkles, Settings2, Trophy, TrendingUp } from 'lucide-react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend } from 'recharts'
import { useStore } from '../lib/store'
import { Button, Card, Field, Input, Pill, Screen, SectionTitle, Segmented, Sheet } from '../components/ui'
import { TierLadder } from '../components/StandardCard'
import { exerciseHistory, e1rmTrendPerWeek, type Session } from '../lib/stats'
import { recommend, settingsFor, fmt, perDumbbell } from '../lib/progression'
import { barKg } from '../lib/plates'
import { ageFromBirthYear, e1rm, standardFor } from '../lib/strength'
import { kg, relDay, shortDate, tonnes } from '../lib/util'

type Metric = 'e1rm' | 'top' | 'volume'

export default function ExerciseDetail() {
  const { id } = useParams()
  const { exById, myWorkouts, workouts, buddies, me } = useStore()
  const nav = useNavigate()
  const [metric, setMetric] = useState<Metric>('e1rm')
  const [range, setRange] = useState<number>(180)
  const [editing, setEditing] = useState(false)
  const ex = exById[id!]
  const hist = useMemo(() => (ex ? exerciseHistory(myWorkouts, ex.id) : []), [ex, myWorkouts])
  const bHists = useMemo(() => (ex ? buddies.map((b) => ({ b, hist: exerciseHistory(workouts.filter((w) => w.user_id === b.id), ex.id) })).filter((x) => x.hist.length) : []), [ex, buddies, workouts])
  if (!ex) return <Screen title="Exercise" back>{null}</Screen>

  const settings = settingsFor(ex, me!.exercise_prefs?.[ex.id])
  const rec = recommend(hist, settings)
  const val = (s: Session) => (metric === 'e1rm' ? s.bestE1rm : metric === 'top' ? s.topWeight : s.volume)
  const cutoff = range ? Date.now() - range * 864e5 : 0
  const points = new Map<string, { t: number; d: string; [k: string]: number | string | undefined }>()
  for (const s of hist) if (+new Date(s.date) >= cutoff) points.set(s.date, { t: +new Date(s.date), d: shortDate(s.date), me: Math.round(val(s) * 10) / 10 })
  for (const { b, hist: bh } of bHists) for (const s of bh) if (+new Date(s.date) >= cutoff) points.set(s.date + b.id, { t: +new Date(s.date), d: shortDate(s.date), [b.id]: Math.round(val(s) * 10) / 10 })
  const data = [...points.values()].sort((a, b) => (a.t as number) - (b.t as number))

  // Records
  const allSets = hist.flatMap((h) => h.sets.map((s) => ({ ...s, date: h.date })))
  const best = allSets.reduce<(typeof allSets)[number] | null>((b, s) => (!b || e1rm(Number(s.weight_kg), s.reps) > e1rm(Number(b.weight_kg), b.reps) ? s : b), null)
  const heaviest = allSets.reduce<(typeof allSets)[number] | null>((b, s) => (!b || Number(s.weight_kg) > Number(b.weight_kg) ? s : b), null)
  const bestVol = hist.reduce<Session | null>((b, s) => (!b || s.volume > b.volume ? s : b), null)
  const repRecords = [1, 2, 3, 5, 8, 10, 12].map((r) => {
    const w = Math.max(0, ...allSets.filter((s) => s.reps >= r).map((s) => Number(s.weight_kg)))
    return { r, w }
  }).filter((x) => x.w > 0)
  const trend = e1rmTrendPerWeek(hist)
  const bestE = best ? e1rm(Number(best.weight_kg), best.reps) : 0
  const std = ex.big3 && bestE && me!.sex && me!.bodyweight_kg ? standardFor(ex.big3, bestE, Number(me!.bodyweight_kg), me!.sex, ageFromBirthYear(me!.birth_year)) : null

  return (
    <Screen title={ex.name} back large={false} right={<button onClick={() => setEditing(true)} className="text-accent" aria-label="Exercise settings"><Settings2 size={20} /></button>}>
      <div className="mb-3 text-[13px] capitalize text-muted">{ex.muscle_group} · {ex.equipment}{perDumbbell(ex) && <span className="normal-case"> · weights are per dumbbell</span>}</div>

      <Card className="bg-accent/10">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-accent"><Sparkles size={14} />Next session</div>
        <div className="mt-1 text-[20px] font-bold">{rec.headline}</div>
        <div className="mt-1 text-[14px] text-ink/80">{rec.reason}</div>
        {rec.note && <div className="mt-1 text-[13px] text-gold">{rec.note}</div>}
      </Card>

      <div className="mt-4"><Segmented value={metric} onChange={setMetric} options={[{ value: 'e1rm', label: 'Est. 1RM' }, { value: 'top', label: 'Top set' }, { value: 'volume', label: 'Volume' }]} /></div>
      <Card className="mt-2 px-2">
        {data.length >= 1 ? (
          <div className="h-52">
            <ResponsiveContainer>
              <LineChart data={data} margin={{ left: -14, right: 10, top: 10 }}>
                <XAxis dataKey="d" tick={{ fill: '#5b616b', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis domain={['auto', 'auto']} tick={{ fill: '#5b616b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: '#1b1e24', border: 'none', borderRadius: 12 }} labelStyle={{ color: '#8a919c' }} />
                {bHists.length > 0 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
                <Line dataKey="me" name="You" stroke={me!.color} strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
                {bHists.map(({ b }) => <Line key={b.id} dataKey={b.id} name={b.display_name.split(' ')[0]} stroke={b.color} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 2 }} connectNulls />)}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : <div className="p-6 text-center text-[14px] text-muted">No sessions in this range yet.</div>}
        <div className="mt-1 flex justify-center gap-1">
          {[[30, '1M'], [90, '3M'], [180, '6M'], [365, '1Y'], [0, 'All']].map(([d, l]) => (
            <button key={l} onClick={() => setRange(d as number)} className={`rounded-full px-3 py-1 text-[12px] font-semibold ${range === d ? 'bg-surface-3 text-ink' : 'text-muted'}`}>{l}</button>
          ))}
        </div>
      </Card>
      {trend != null && (
        <div className="mt-2 flex items-center gap-2 px-1 text-[13px] text-muted">
          <TrendingUp size={15} className={trend >= 0 ? 'text-ok' : 'text-danger'} />
          Trend: <b className={trend >= 0 ? 'text-ok' : 'text-danger'}>{trend >= 0 ? '+' : ''}{trend.toFixed(1)} kg/week</b> on est. 1RM (last 4 months)
        </div>
      )}

      {std && (
        <Card className="mt-3">
          <div className="flex items-center justify-between"><div className="font-semibold">Strength level</div><Pill>{std.tier}</Pill></div>
          <div className="mt-1 text-[14px]">Stronger than <b className="text-accent">{Math.round(std.percentile)}%</b> of gym-goers · {std.ratio.toFixed(2)}× bodyweight</div>
          <TierLadder std={std} oneRm={bestE} />
        </Card>
      )}

      {hist.length > 0 && (
        <>
          <SectionTitle>Personal records</SectionTitle>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Card className="px-2 py-3"><div className="num text-[18px] font-bold">{kg(bestE, 1)}</div><div className="text-[11px] text-muted">Est. 1RM</div><div className="num text-[11px] text-dim">{best && `${fmt(Number(best.weight_kg))}×${best.reps}`}</div></Card>
            <Card className="px-2 py-3"><div className="num text-[18px] font-bold">{heaviest ? fmt(Number(heaviest.weight_kg)) : '–'}</div><div className="text-[11px] text-muted">Heaviest</div><div className="num text-[11px] text-dim">{heaviest && shortDate(heaviest.date)}</div></Card>
            <Card className="px-2 py-3"><div className="num text-[18px] font-bold">{bestVol ? tonnes(bestVol.volume) : '–'}</div><div className="text-[11px] text-muted">Best volume</div><div className="num text-[11px] text-dim">{bestVol && shortDate(bestVol.date)}</div></Card>
          </div>
          <Card className="mt-2">
            <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-muted"><Trophy size={14} className="text-gold" />Rep records (heaviest weight for at least N reps)</div>
            <div className="grid grid-cols-4 gap-2 text-center">
              {repRecords.map(({ r, w }) => (
                <div key={r} className="rounded-xl bg-surface-2 py-2"><div className="num text-[15px] font-bold">{fmt(w)}</div><div className="text-[11px] text-muted">{r} rep{r > 1 ? 's' : ''}</div></div>
              ))}
            </div>
          </Card>

          <SectionTitle>History</SectionTitle>
          <div className="space-y-2">
            {hist.slice(0, 30).map((h) => (
              <Card key={h.workoutId} onClick={() => nav(`/history/${h.workoutId}`)} className="py-3">
                <div className="flex justify-between text-[13px] text-muted"><span>{relDay(h.date)}</span><span className="num">e1RM {kg(h.bestE1rm, 1)}</span></div>
                <div className="num mt-1 text-[15px]">{h.sets.map((s) => `${fmt(Number(s.weight_kg))}×${s.reps}`).join('  ·  ')}</div>
              </Card>
            ))}
          </div>
        </>
      )}
      <ExerciseSettings open={editing} onClose={() => setEditing(false)} exId={ex.id} />
    </Screen>
  )
}

function ExerciseSettings({ open, onClose, exId }: { open: boolean; onClose: () => void; exId: string }) {
  const { exById, me, updateProfile } = useStore()
  const s = settingsFor(exById[exId], me!.exercise_prefs?.[exId])
  const isBarbell = exById[exId]?.equipment === 'barbell'
  const [v, setV] = useState({ rep_min: String(s.rep_min), rep_max: String(s.rep_max), increment_kg: String(s.increment_kg), rest_sec: String(s.rest_sec), bar_kg: fmt(barKg(exById[exId], me!.exercise_prefs?.[exId])) })
  const save = async () => {
    const p = { ...me!.exercise_prefs?.[exId], rep_min: parseInt(v.rep_min), rep_max: parseInt(v.rep_max), increment_kg: parseFloat(v.increment_kg), rest_sec: parseInt(v.rest_sec) }
    if (!(p.rep_min > 0 && p.rep_max >= p.rep_min && p.increment_kg >= 0 && p.rest_sec >= 0)) return alert('Check the values: max reps must be ≥ min reps.')
    if (isBarbell) {
      const bar = parseFloat(v.bar_kg)
      if (!(bar >= 0 && bar <= 50)) return alert('Bar weight should be between 0 and 50 kg.')
      Object.assign(p, { bar_kg: bar })
    }
    await updateProfile({ exercise_prefs: { ...me!.exercise_prefs, [exId]: p } })
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Progression settings">
      <p className="mb-4 text-[14px] text-muted">Smart targets use <b className="text-ink">double progression</b>: keep the weight until you hit the top of the rep range on every set, then add the increment.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Min reps"><Input type="number" inputMode="numeric" value={v.rep_min} onChange={(e) => setV({ ...v, rep_min: e.target.value })} /></Field>
        <Field label="Max reps"><Input type="number" inputMode="numeric" value={v.rep_max} onChange={(e) => setV({ ...v, rep_max: e.target.value })} /></Field>
        <Field label="Increment (kg)"><Input type="number" inputMode="decimal" value={v.increment_kg} onChange={(e) => setV({ ...v, increment_kg: e.target.value })} /></Field>
        <Field label="Rest (seconds)"><Input type="number" inputMode="numeric" value={v.rest_sec} onChange={(e) => setV({ ...v, rest_sec: e.target.value })} /></Field>
        {isBarbell && <Field label="Bar weight (kg)"><Input type="number" inputMode="decimal" value={v.bar_kg} onChange={(e) => setV({ ...v, bar_kg: e.target.value })} /></Field>}
      </div>
      {isBarbell && <p className="mt-2 text-[13px] text-muted">Added to the plates you type when plate entry is on. Standard Olympic bar is 20 kg, EZ bars are about 10 kg.</p>}
      <Button size="lg" block className="mt-5" onClick={save}>Save</Button>
    </Sheet>
  )
}
