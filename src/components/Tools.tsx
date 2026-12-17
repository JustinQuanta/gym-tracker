import { useEffect, useRef, useState } from 'react'
import { Sheet, Input } from './ui'
import { platesPerSide, PLATES_KG } from '../lib/progression'
import { clock, haptic } from '../lib/util'

const PLATE_COLORS: Record<number, string> = { 25: '#E5484D', 20: '#3E63DD', 15: '#F5D90A', 10: '#30A46C', 5: '#F2F4F7', 2.5: '#8A919C', 1.25: '#5B616B' }

export function PlateCalculator({ open, onClose, initial }: { open: boolean; onClose: () => void; initial: number }) {
  const [w, setW] = useState(String(initial || 60))
  const [bar, setBar] = useState(20)
  useEffect(() => { if (open) setW(String(initial || 60)) }, [open, initial])
  const total = parseFloat(w) || 0
  const { plates, remainder } = platesPerSide(total, bar)
  return (
    <Sheet open={open} onClose={onClose} title="Plate calculator">
      <div className="flex gap-3">
        <Input type="number" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} className="num text-center text-[22px] font-bold" />
        <div className="flex rounded-2xl bg-surface-2 p-1">
          {[20, 15, 10].map((b) => <button key={b} onClick={() => setBar(b)} className={`rounded-xl px-3 text-[13px] font-semibold ${bar === b ? 'bg-surface-3' : 'text-muted'}`}>{b} kg bar</button>)}
        </div>
      </div>
      <div className="my-8 flex h-40 items-center justify-center">
        <div className="h-4 w-10 rounded-l bg-zinc-400" />
        <div className="h-8 w-3 bg-zinc-300" />
        {plates.map((p, i) => (
          <div key={i} className="mx-[1px] rounded-sm" style={{ background: PLATE_COLORS[p], height: 40 + p * 4.4, width: p >= 10 ? 16 : 10 }} />
        ))}
        <div className="h-4 w-14 rounded-r bg-zinc-400" />
      </div>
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

export const restTimer = {
  start(sec: number) { localStorage.setItem(REST, JSON.stringify({ endsAt: Date.now() + sec * 1000, total: sec })); window.dispatchEvent(new Event('rest')) },
  stop() { localStorage.removeItem(REST); window.dispatchEvent(new Event('rest')) },
  get(): { endsAt: number; total: number } | null { return JSON.parse(localStorage.getItem(REST) || 'null') },
}

export function RestTimerBar() {
  const [t, setT] = useState(restTimer.get())
  const [now, setNow] = useState(Date.now())
  const fired = useRef(false)
  useEffect(() => {
    const on = () => { setT(restTimer.get()); fired.current = false }
    window.addEventListener('rest', on)
    const i = setInterval(() => setNow(Date.now()), 250)
    return () => { window.removeEventListener('rest', on); clearInterval(i) }
  }, [])
  useEffect(() => {
    if (t && t.endsAt <= now && !fired.current) {
      fired.current = true
      beep(); haptic(400)
      setTimeout(() => restTimer.stop(), 1500)
    }
  }, [now, t])
  if (!t) return null
  const left = (t.endsAt - now) / 1000
  const adjust = (d: number) => { const n = { ...t, endsAt: t.endsAt + d * 1000, total: Math.max(5, t.total + d) }; localStorage.setItem(REST, JSON.stringify(n)); setT(n) }
  return (
    <div className="fixed inset-x-3 bottom-[calc(max(env(safe-area-inset-bottom),8px)+76px)] z-40 overflow-hidden rounded-2xl bg-surface-2 shadow-2xl shadow-black/60">
      <div className="absolute inset-y-0 left-0 bg-accent/15 transition-[width] duration-300" style={{ width: `${Math.max(0, left / t.total) * 100}%` }} />
      <div className="relative flex items-center gap-2 px-4 py-3">
        <div className="flex-1">
          <div className="text-[12px] text-muted">{left > 0 ? 'Rest' : 'Go! Next set'}</div>
          <div className="num text-[24px] font-bold leading-tight">{clock(Math.ceil(Math.max(0, left)))}</div>
        </div>
        <button onClick={() => adjust(-15)} className="press h-10 rounded-full bg-surface-3 px-4 text-[14px] font-semibold">−15</button>
        <button onClick={() => adjust(15)} className="press h-10 rounded-full bg-surface-3 px-4 text-[14px] font-semibold">+15</button>
        <button onClick={() => restTimer.stop()} className="press h-10 rounded-full bg-accent px-4 text-[14px] font-bold text-accent-ink">Skip</button>
      </div>
    </div>
  )
}
