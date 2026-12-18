import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Crown, Flame, Trophy, Swords, TrendingUp, CalendarCheck, Scale } from 'lucide-react'
import { useStore } from '../lib/store'
import { Avatar, Card, Pill, Screen, SectionTitle, Segmented } from '../components/ui'
import CrewSetup from '../components/CrewSetup'
import { bestE1rm, prsInWorkout, sessionsInWeek, weekStreak, workoutVolume } from '../lib/stats'
import { dots } from '../lib/strength'
import { fmt } from '../lib/progression'
import { cx, kg, relDay, tonnes } from '../lib/util'
import { rank, sharedLifts, standings, ALL_CAP_PCT, ALL_MIN_SESSIONS, type Board, type Standing } from '../lib/leaderboard'
import type { Big3, Profile } from '../lib/types'

const LIFTS: { key: Big3; label: string }[] = [{ key: 'squat', label: 'Squat' }, { key: 'bench', label: 'Bench' }, { key: 'deadlift', label: 'Deadlift' }]

export default function Crew() {
  const { me, buddies, buddy, setBuddyId, crews, workouts, exercises, profiles, exById } = useStore()
  const nav = useNavigate()

  if (!crews.length || !buddy) {
    return (
      <Screen title="Crew">
        <p className="mb-4 text-[15px] text-muted">{crews.length ? 'Waiting for your buddy to join. Send them the code below.' : 'Link up with your gym buddy to compare lifts and cheer each other on.'}</p>
        <CrewSetup />
      </Screen>
    )
  }

  const wOf = (p: Profile) => workouts.filter((w) => w.user_id === p.id)
  const stat = (p: Profile) => {
    const ws = wOf(p)
    const lifts = Object.fromEntries(LIFTS.map((l) => { const ex = exercises.find((e) => e.big3 === l.key); return [l.key, ex ? bestE1rm(ws, ex.id) : 0] })) as Record<Big3, number>
    const total = lifts.squat + lifts.bench + lifts.deadlift
    const since = Date.now() - 30 * 864e5
    const recent = ws.filter((w) => +new Date(w.started_at) >= since)
    return {
      lifts, total,
      dots: total && p.sex && p.bodyweight_kg && lifts.squat && lifts.bench && lifts.deadlift ? dots(total, Number(p.bodyweight_kg), p.sex) : 0,
      week: sessionsInWeek(workouts, p.id), streak: weekStreak(workouts, p.id, p.weekly_goal),
      sessions30: recent.length, volume30: recent.reduce((a, w) => a + workoutVolume(w), 0),
    }
  }
  const a = stat(me!), b = stat(buddy!)

  const rows: { label: string; a: number; b: number; fmt: (n: number) => string }[] = [
    ...LIFTS.map((l) => ({ label: l.label, a: a.lifts[l.key], b: b.lifts[l.key], fmt: (n: number) => (n ? kg(n, 0) : '–') })),
    { label: 'Total', a: a.total, b: b.total, fmt: (n: number) => (n ? kg(n, 0) : '–') },
    { label: 'DOTS', a: a.dots, b: b.dots, fmt: (n: number) => (n ? String(Math.round(n)) : '–') },
  ]
  const feed = workouts.slice(0, 30)

  return (
    <Screen title="Crew">
      <Leaderboard people={[me!, ...buddies]} />

      <SectionTitle>Head to head</SectionTitle>
      {buddies.length > 1 && (
        <div className="-mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1">
          {buddies.map((b) => (
            <button key={b.id} onClick={() => setBuddyId(b.id)}
              className={cx('press flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[14px] font-semibold', b.id === buddy.id ? 'bg-surface-3 text-ink' : 'bg-surface-2 text-muted')}
              style={b.id === buddy.id ? { boxShadow: `inset 0 0 0 2px ${b.color}` } : undefined}>
              <Avatar name={b.display_name} color={b.color} size={26} />{b.display_name.split(' ')[0]}
            </button>
          ))}
        </div>
      )}
      <Card>
        <div className="flex items-center justify-between">
          <div className="flex flex-col items-center gap-1"><Avatar name={me!.display_name} color={me!.color} size={52} /><div className="text-[14px] font-semibold">You</div></div>
          <div className="flex flex-col items-center text-muted"><Swords size={22} /><div className="text-[11px] font-semibold uppercase tracking-wider">vs</div></div>
          <div className="flex flex-col items-center gap-1"><Avatar name={buddy.display_name} color={buddy.color} size={52} /><div className="text-[14px] font-semibold">{buddy.display_name.split(' ')[0]}</div></div>
        </div>
        <div className="mt-4 space-y-3">
          {rows.map((r) => {
            const sum = r.a + r.b || 1
            const lead = r.a === r.b ? 0 : r.a > r.b ? -1 : 1
            return (
              <div key={r.label}>
                <div className="flex items-center justify-between text-[15px]">
                  <span className={cx('num flex items-center gap-1 font-bold', lead === -1 && 'text-accent')}>{lead === -1 && <Crown size={14} />}{r.fmt(r.a)}</span>
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-muted">{r.label}</span>
                  <span className={cx('num flex items-center gap-1 font-bold')} style={lead === 1 ? { color: buddy.color } : undefined}>{r.fmt(r.b)}{lead === 1 && <Crown size={14} />}</span>
                </div>
                <div className="mt-1 flex h-1.5 gap-1 overflow-hidden rounded-full">
                  <div className="rounded-full" style={{ width: `${(r.a / sum) * 100}%`, background: me!.color }} />
                  <div className="rounded-full" style={{ width: `${(r.b / sum) * 100}%`, background: buddy.color }} />
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-3 text-center text-[12px] text-dim">Lifts are best estimated 1RMs. DOTS adjusts for bodyweight, so it's the fair pound-for-pound comparison.</div>
      </Card>
      <SharedLifts a={me!} b={buddy} />

      <SectionTitle>This week</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        {[{ p: me!, s: a, label: 'You' }, ...buddies.map((p) => ({ p, s: p.id === buddy.id ? b : stat(p), label: p.display_name.split(' ')[0] }))].map(({ p, s, label }) => (
          <Card key={p.id}>
            <div className="text-[13px] font-semibold" style={{ color: p.color }}>{label}</div>
            <div className="num mt-1 text-[22px] font-bold">{s.week}/{p.weekly_goal}<span className="text-[13px] font-medium text-muted"> this week</span></div>
            <div className="mt-1 flex items-center gap-1 text-[13px] text-gold"><Flame size={14} />{s.streak} wk streak</div>
            <div className="num mt-1 text-[12px] text-muted">30 days: {s.sessions30} sessions · {tonnes(s.volume30)}</div>
          </Card>
        ))}
      </div>

      <SectionTitle>Feed</SectionTitle>
      <div className="space-y-2">
        {feed.map((w) => {
          const p = profiles[w.user_id]
          const prs = prsInWorkout(w, workouts)
          return (
            <Card key={w.id} onClick={() => nav(`/history/${w.id}`)}>
              <div className="flex items-center gap-3">
                <Avatar name={p?.display_name ?? '?'} color={p?.color ?? '#888'} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-semibold">{w.user_id === me!.id ? 'You' : p?.display_name}</div>
                  <div className="text-[12px] text-muted">{relDay(w.started_at)} · {w.name}</div>
                </div>
                {w.workout_reactions.length > 0 && <span className="text-[13px]">💪 {w.workout_reactions.length}</span>}
              </div>
              {prs.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {prs.filter((x) => x.kind === 'e1rm').slice(0, 3).map((x) => (
                    <Pill key={x.set.id} color="var(--color-gold)"><Trophy size={11} />{exById[x.exerciseId]?.name.replace(/ \(.*\)/, '')} {fmt(Number(x.set.weight_kg))}×{x.set.reps}</Pill>
                  ))}
                </div>
              )}
              <div className="num mt-2 text-[13px] text-muted">{w.workout_sets.length} sets · {tonnes(workoutVolume(w))}</div>
            </Card>
          )
        })}
      </div>

      <SectionTitle>Invite</SectionTitle>
      <CrewSetup />
    </Screen>
  )
}

function SharedLifts({ a, b }: { a: Profile; b: Profile }) {
  const { workouts, exercises, exById } = useStore()
  const [unit, setUnit] = useState<'bw' | 'kg'>(() => (localStorage.getItem('ironpair.h2hUnit') as 'bw' | 'kg') || 'bw')
  const [all, setAll] = useState(false)
  const rows = useMemo(() => sharedLifts(a, b, workouts, exercises), [a, b, workouts, exercises])
  const pickUnit = (u: 'bw' | 'kg') => { setUnit(u); localStorage.setItem('ironpair.h2hUnit', u) }
  const canBw = !!a.bodyweight_kg && !!b.bodyweight_kg
  const u = canBw ? unit : 'kg'
  const shown = all ? rows : rows.slice(0, 6)
  const first = b.display_name.split(' ')[0]
  return (
    <Card className="mt-2">
      <div className="flex items-center gap-2">
        <div className="flex-1 text-[15px] font-bold">Other exercises</div>
        {canBw && <div className="w-40"><Segmented value={u} onChange={pickUnit} options={[{ value: 'bw', label: '× BW' }, { value: 'kg', label: 'kg' }]} /></div>}
      </div>
      {!rows.length ? (
        <p className="mt-2 text-[13px] text-muted">Exercises you and {first} have both logged with weight show up here, compared pound for pound.</p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {shown.map((r) => {
            const ex = exById[r.exerciseId]
            const av = u === 'bw' ? r.aRatio ?? 0 : r.a, bv = u === 'bw' ? r.bRatio ?? 0 : r.b
            const lead = Math.abs(av - bv) < 1e-9 ? 0 : av > bv ? -1 : 1
            const f = (v: number, kgv: number) => (u === 'bw' ? `${v.toFixed(2)}×` : kg(kgv, 0))
            return (
              <div key={r.exerciseId} className="flex items-center gap-2 text-[14px]">
                <span className={cx('num w-16 font-bold', lead === -1 && 'text-accent')}>{f(av, r.a)}</span>
                <span className="min-w-0 flex-1 text-center">
                  <span className="block truncate text-[13px] font-semibold">{ex?.name.replace(/ \(.*\)/, '')}</span>
                  {ex?.equipment === 'machine' || ex?.equipment === 'cable' ? <span className="block text-[11px] text-dim">fair on the same machine only</span> : ex?.equipment === 'dumbbell' ? <span className="block text-[11px] text-dim">per dumbbell</span> : null}
                </span>
                <span className="num w-16 text-right font-bold" style={lead === 1 ? { color: b.color } : undefined}>{f(bv, r.b)}</span>
              </div>
            )
          })}
          {rows.length > 6 && <button onClick={() => setAll(!all)} className="w-full pt-1 text-center text-[13px] font-semibold text-accent">{all ? 'Show less' : `Show all ${rows.length}`}</button>}
        </div>
      )}
      <div className="mt-3 text-center text-[12px] text-dim">{u === 'bw' ? 'Best estimated 1RM ÷ bodyweight, so lighter lifters aren\'t at a disadvantage.' : canBw ? 'Best estimated 1RM.' : 'Best estimated 1RM. Add both bodyweights in Settings to compare per kg of bodyweight.'}</div>
    </Card>
  )
}

const MEDALS = ['🥇', '🥈', '🥉']
const BOARDS: { value: Board; label: string; icon: typeof Trophy; blurb: string }[] = [
  { value: 'improvement', label: 'Improved', icon: TrendingUp, blurb: 'Big 3 gain vs. your own starting point, so everyone competes against themselves.' },
  { value: 'consistency', label: 'Showed up', icon: CalendarCheck, blurb: "Sessions logged vs. each person's own weekly goal." },
  { value: 'prs', label: 'PRs', icon: Trophy, blurb: 'New estimated-1RM records set in this period.' },
  { value: 'dots', label: 'DOTS', icon: Scale, blurb: 'Pound-for-pound strength: Big 3 total adjusted for bodyweight.' },
]
const ALL_META = { blurb: `Average gain across every weighted exercise (machines and dumbbells too), each vs. your own start. Counts after ${ALL_MIN_SESSIONS} sessions, max +${ALL_CAP_PCT}% per exercise.` }
const PERIODS: { value: number; label: string }[] = [{ value: 28, label: '4 weeks' }, { value: 84, label: '12 weeks' }, { value: 0, label: 'All time' }]
const SHORT: Record<Big3, string> = { squat: 'SQ', bench: 'BP', deadlift: 'DL' }

const pct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`

function Leaderboard({ people }: { people: Profile[] }) {
  const { me, workouts, exercises } = useStore()
  const nav = useNavigate()
  const [board, setBoard] = useState<Board>(() => (localStorage.getItem('ironpair.board') as Board) || 'improvement')
  const [days, setDays] = useState<number>(() => Number(localStorage.getItem('ironpair.period') ?? 28))
  const pick = (b: Board) => { setBoard(b); localStorage.setItem('ironpair.board', b) }
  const pickDays = (d: number) => { setDays(d); localStorage.setItem('ironpair.period', String(d)) }
  const list = useMemo(() => rank(standings(people, workouts, exercises, days || null), board), [people, workouts, exercises, days, board])
  const tab: Board = board === 'improvement_all' ? 'improvement' : board
  const meta = board === 'improvement_all' ? ALL_META : BOARDS.find((x) => x.value === tab)!

  const main = (s: Standing) =>
    board === 'improvement' ? (s.improvement == null ? '–' : pct(s.improvement))
      : board === 'improvement_all' ? (s.improvementAll == null ? '–' : pct(s.improvementAll))
      : board === 'consistency' ? `${Math.round(Math.min(s.consistency, 9.99) * 100)}%`
      : board === 'prs' ? String(s.prs)
      : s.dots ? String(Math.round(s.dots)) : '–'
  const sub = (s: Standing) =>
    board === 'improvement' ? (s.lifts.length ? s.lifts.map((l) => `${SHORT[l.lift]}\u00a0${l.pct >= 0 ? '+' : ''}${Math.round(l.pct)}%`).join('\u00a0· ') : 'Log squat, bench or deadlift to enter')
      : board === 'improvement_all' ? (s.allLifts.length ? `${s.allLifts.length} exercise${s.allLifts.length === 1 ? '' : 's'} · best\u00a0${s.allLifts[0].pct >= 0 ? '+' : ''}${Math.round(s.allLifts[0].pct)}%` : `Log any weighted exercise in ${ALL_MIN_SESSIONS}+ sessions to enter`)
      : board === 'consistency' ? `${s.sessions} of ${s.target} planned sessions`
      : board === 'prs' ? `${s.sessions} session${s.sessions === 1 ? '' : 's'}`
      : s.dots ? 'Big 3 total ÷ bodyweight' : 'Needs all 3 lifts + bodyweight'
  const hasScore = (s: Standing) => (board === 'improvement' ? s.improvement != null : board === 'improvement_all' ? s.improvementAll != null : board === 'dots' ? s.dots > 0 : board === 'prs' ? s.prs > 0 : s.sessions > 0)
  let place = 0

  return (
    <Card>
      <div className="flex items-center gap-2"><Crown size={18} className="text-gold" /><div className="flex-1 text-[17px] font-bold">Leaderboard</div>
        <select value={days} onChange={(e) => pickDays(Number(e.target.value))} aria-label="Period" className="rounded-full bg-surface-2 px-3 py-1 text-[13px] font-semibold text-ink">
          {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
      </div>
      <div className="mt-3"><Segmented value={tab} onChange={pick} options={BOARDS.map((b) => ({ value: b.value, label: b.label }))} /></div>
      {tab === 'improvement' && (
        <div className="mt-2 flex gap-1.5">
          {([['improvement', 'Big 3'], ['improvement_all', 'All exercises']] as [Board, string][]).map(([v, l]) => (
            <button key={v} onClick={() => pick(v)} className={cx('press rounded-full px-3 py-1 text-[13px] font-semibold', board === v ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-muted')}>{l}</button>
          ))}
        </div>
      )}
      <div className="mt-2 text-[12px] text-dim">{meta.blurb} <button onClick={() => nav('/guide?s=crew')} className="font-semibold text-accent">How it works</button></div>
      <div className="mt-3 space-y-2">
        {list.map((s, i) => {
          const scored = hasScore(s)
          if (scored && (i === 0 || main(s) !== main(list[i - 1]))) place = i
          const isMe = s.profile.id === me!.id
          return (
            <div key={s.profile.id} className={cx('flex items-center gap-2.5 rounded-2xl px-3 py-2.5', isMe ? 'bg-accent/10' : 'bg-surface-2')}>
              <div className="w-6 shrink-0 text-center text-[18px]">{scored ? MEDALS[place] ?? <span className="num text-[15px] font-bold text-muted">{place + 1}</span> : <span className="text-[15px] text-dim">–</span>}</div>
              <Avatar name={s.profile.display_name} color={s.profile.color} size={36} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[15px] font-semibold"><span className="truncate">{isMe ? 'You' : s.profile.display_name.split(' ')[0]}</span>
                  {s.streak > 0 && <span className="flex shrink-0 items-center gap-0.5 text-[12px] font-semibold text-gold"><Flame size={12} />{s.streak}</span>}
                </div>
                <div className="num text-[12px] leading-snug text-muted">{sub(s)}</div>
              </div>
              <div className={cx('num shrink-0 text-[18px] font-bold', scored && place === 0 ? 'text-accent' : 'text-ink')}>{main(s)}</div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
