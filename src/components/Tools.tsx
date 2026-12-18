import { useEffect, useRef, useState } from 'react'
import { Sheet, Input } from './ui'
import { useStore } from '../lib/store'
import { platesPerSide, PLATES_KG, settingsFor } from '../lib/progression'
import { clock, cx, haptic } from '../lib/util'

const PLATE_COLORS: Record<number, string> = { 25: '#E5484D', 20: '#3E63DD', 15: '#F5D90A', 10: '#30A46C', 5: '#F2F4F7', 2.5: '#8A919C', 1.25: '#5B616B' }

/** Side view of a loaded bar (one side's plates). `scale` shrinks it for the inline preview. */
export function BarDiagram({ plates, scale = 1 }: { plates: number[]; scale?: number }) {
  const px = (n: number) => Math.max(2, Math.round(n * scale))
  return (
    <div className="flex items-center justify-center" aria-hidden>
      <div className="rounded-l bg-zinc-400" style={{ height: px(16), width: px(40) }} />
      <div className="bg-zinc-300" style={{ height: px(32), width: px(12) }} />
      {plates.map((p, i) => (
        <div key={i} className="rounded-sm" style={{ background: PLATE_COLORS[p], height: px(40 + p * 4.4), width: px(p >= 10 ? 16 : 10), margin: `0 ${scale < 1 ? 0.5 : 1}px` }} />
      ))}
      <div className="rounded-r bg-zinc-400" style={{ height: px(16), width: px(56) }} />
    </div>
  )
}

export function PlateCalculator({ open, onClose, initial, initialBar = 20 }: { open: boolean; onClose: () => void; initial: number; initialBar?: number }) {
  const [w, setW] = useState(String(initial || 60))
  const [bar, setBar] = useState(initialBar)
  useEffect(() => { if (open) { setW(String(initial || 60)); setBar(initialBar) } }, [open, initial, initialBar])
  const bars = [...new Set([20, 15, 10, initialBar])].sort((a, b) => b - a)
  const total = parseFloat(w) || 0
  const { plates, remainder } = platesPerSide(total, bar)
  return (
    <Sheet open={open} onClose={onClose} title="Plate calculator">
      <div className="flex gap-3">
        <Input type="number" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} className="num text-center text-[22px] font-bold" />
        <div className="flex rounded-2xl bg-surface-2 p-1">
          {bars.map((b) => <button key={b} onClick={() => setBar(b)} className={`rounded-xl px-3 text-[13px] font-semibold ${bar === b ? 'bg-surface-3' : 'text-muted'}`}>{b} kg bar</button>)}
        </div>
      </div>
      <div className="my-8 flex h-40 items-center justify-center"><BarDiagram plates={plates} /></div>
      <div className="text-center">
        <div className="text-[13px] text-muted">Each side</div>
        <div className="num mt-1 text-[20px] font-bold">{plates.length ? plates.join(' + ') : 'Empty bar'}</div>
        {remainder > 0 && <div className="mt-1 text-[13px] text-gold">{remainder} kg can't be loaded with standard plates</div>}
        <div className="mt-4 text-[12px] text-dim">Plates: {PLATES_KG.join(', ')} kg</div>
      </div>
    </Sheet>
  )
}

/* ---------------- Rest timer ---------------- */
const REST = 'ironpair.rest'
let audioCtx: AudioContext | null = null
export function primeAudio() {
  try { audioCtx ??= new AudioContext(); if (audioCtx.state === 'suspended') audioCtx.resume() } catch { /* ignore */ }
}
function beep() {
  if (!audioCtx) return
  const t = audioCtx.currentTime
  for (const [i, f] of [880, 880, 1320].entries()) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain()
    o.frequency.value = f; o.connect(g); g.connect(audioCtx.destination)
    g.gain.setValueAtTime(0.0001, t + i * 0.25); g.gain.exponentialRampToValueAtTime(0.3, t + i * 0.25 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.25 + 0.2)
    o.start(t + i * 0.25); o.stop(t + i * 0.25 + 0.22)
  }
}

export interface RestState {
  endsAt: number
  total: number
  /** Exercise the rest belongs to, and its default rest, so an adjusted time can be saved as the new default. */
  exerciseId?: string
  base?: number
  next?: string
}
const AUTO = 'ironpair.autoRest'

export const restTimer = {
  start(sec: number, extra: Omit<RestState, 'endsAt' | 'total'> = {}) {
    localStorage.setItem(REST, JSON.stringify({ endsAt: Date.now() + sec * 1000, total: sec, ...extra }))
    window.dispatchEvent(new Event('rest'))
  },
  stop() { localStorage.removeItem(REST); window.dispatchEvent(new Event('rest')) },
  get(): RestState | null { return JSON.parse(localStorage.getItem(REST) || 'null') },
  set(t: RestState) { localStorage.setItem(REST, JSON.stringify(t)); window.dispatchEvent(new Event('rest')) },
  get auto() { return localStorage.getItem(AUTO) !== '0' },
  set auto(on: boolean) { localStorage.setItem(AUTO, on ? '1' : '0') },
}

/** Overtime after which the bar hides itself (you've clearly moved on). */
const MAX_OVER = 10 * 60

export function RestTimerBar() {
  const { me, exById, updateProfile } = useStore()
  const [t, setT] = useState(restTimer.get())
  const [now, setNow] = useState(Date.now())
  const fired = useRef(false)
  useEffect(() => {
    const on = () => { const n = restTimer.get(); setT(n); fired.current = !!n && n.endsAt <= Date.now() }
    on()
    window.addEventListener('rest', on)
    const i = setInterval(() => setNow(Date.now()), 250)
    return () => { window.removeEventListener('rest', on); clearInterval(i) }
  }, [])
  useEffect(() => {
    if (!t) return
    if (t.endsAt <= now && !fired.current) { fired.current = true; beep(); haptic(400) }
    if (now - t.endsAt > MAX_OVER * 1000) restTimer.stop()
  }, [now, t])
  if (!t) return null
  const left = (t.endsAt - now) / 1000
  const over = left <= 0
  const adjust = (d: number) => {
    const total = Math.max(5, t.total + d)
    restTimer.set({ ...t, endsAt: t.endsAt + (total - t.total) * 1000, total })
  }
  const ex = t.exerciseId ? exById[t.exerciseId] : undefined
  const canSave = !!ex && t.base !== undefined && t.total !== t.base
  const saveDefault = async () => {
    if (!ex || !me) return
    await updateProfile({ exercise_prefs: { ...me.exercise_prefs, [ex.id]: { ...me.exercise_prefs?.[ex.id], ...settingsFor(ex, me.exercise_prefs?.[ex.id]), rest_sec: t.total } } })
    restTimer.set({ ...t, base: t.total })
  }
  return (
    <div role="timer" aria-live="polite" className={cx('fixed inset-x-3 bottom-[calc(max(env(safe-area-inset-bottom),8px)+12px)] z-40 overflow-hidden rounded-2xl bg-surface-2 shadow-2xl shadow-black/60', over && 'ring-1 ring-gold/50')}>
      {over && <div className="absolute inset-0 bg-gold/15" />}
      {!over && <div className="absolute inset-y-0 left-0 bg-accent/15 transition-[width] duration-300" style={{ width: `${Math.max(0, left / t.total) * 100}%` }} />}
      <div className="relative px-4 pb-3 pt-2.5">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <div className={cx('text-[12px] font-semibold', over ? 'text-gold' : 'text-muted')}>{over ? 'Rest over. Time for your next set' : `Rest · ${clock(t.total)}`}</div>
            <div className={cx('num text-[28px] font-bold leading-tight', over && 'text-gold')}>{over ? `+${clock(-left)}` : clock(Math.ceil(left))}</div>
          </div>
          {!over && <button onClick={() => adjust(-15)} className="press h-10 rounded-full bg-surface-3 px-3.5 text-[14px] font-semibold">−15</button>}
          <button onClick={() => adjust(15)} className="press h-10 rounded-full bg-surface-3 px-3.5 text-[14px] font-semibold">+15</button>
          <button onClick={() => restTimer.stop()} className="press h-10 rounded-full bg-accent px-4 text-[14px] font-bold text-accent-ink">{over ? 'Done' : 'Skip'}</button>
        </div>
        {(t.next || canSave) && (
          <div className="mt-1 flex items-center gap-2 text-[12px]">
            {t.next && <span className="min-w-0 flex-1 truncate text-muted">Next: <span className="text-ink">{t.next}</span></span>}
            {canSave && <button onClick={saveDefault} className="ml-auto shrink-0 font-semibold text-accent">Save {clock(t.total)} for {ex!.name.replace(/ \(.*\)/, '')}</button>}
          </div>
        )}
      </div>
    </div>
  )
}

const PRESETS = [30, 60, 90, 120, 150, 180, 240, 300]

/** Start a rest manually and choose whether it starts by itself after each set. */
export function RestTimerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [auto, setAuto] = useState(restTimer.auto)
  return (
    <Sheet open={open} onClose={onClose} title="Rest timer">
      <div className="grid grid-cols-4 gap-2">
        {PRESETS.map((sec) => (
          <button key={sec} onClick={() => { primeAudio(); restTimer.start(sec); onClose() }} className="press num h-14 rounded-2xl bg-surface-2 text-[17px] font-bold">{clock(sec)}</button>
        ))}
      </div>
      <label className="mt-5 flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3">
        <div className="flex-1">
          <div className="text-[15px] font-semibold">Start after each set</div>
          <div className="text-[12px] text-muted">Ticking ✓ starts that exercise's rest. Change it per exercise from the timer, or in Progress → exercise → ⚙️.</div>
        </div>
        <input type="checkbox" checked={auto} onChange={(e) => { restTimer.auto = e.target.checked; setAuto(e.target.checked) }} className="h-6 w-6 accent-[var(--color-accent)]" />
      </label>
      <p className="mt-3 text-[12px] text-dim">The screen stays on during a workout so the timer can beep. On iPhone, the silent switch can mute the beep. The timer turns gold when rest is over.</p>
    </Sheet>
  )
}
