import { useState } from 'react'
import { Clock } from 'lucide-react'
import { Button, Sheet } from './ui'
import { cx } from '../lib/util'

/*
 * In-app pickers. The browser's own time/date dialogs (especially Android Chrome's) don't scale with large
 * display or font sizes and can push their "Set" button off-screen, so we never rely on them.
 */

const use12h = () => {
  try { return !!new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 } catch { return false }
}
const pad = (n: number) => String(n).padStart(2, '0')

export function formatTime(hhmm: string, h12 = use12h()): string {
  const [h, m] = hhmm.split(':').map(Number)
  if (!h12) return `${pad(h)}:${pad(m)}`
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`
}

/** A tappable field showing the time; opens a sheet with hour and minute buttons. Value is "HH:MM" (24 h). */
export function TimeField({ value, onChange, title = 'Choose a time' }: { value: string; onChange: (v: string) => void; title?: string }) {
  const [open, setOpen] = useState(false)
  const h12 = use12h()
  const [h0, m0] = (value || '18:00').split(':').map(Number)
  const [h, setH] = useState(h0)
  const [m, setM] = useState(Math.round(m0 / 5) * 5 % 60)
  const show = () => { setH(h0); setM(Math.round(m0 / 5) * 5 % 60); setOpen(true) }
  const hourLabel = (x: number) => (h12 ? `${x % 12 || 12}${x < 12 ? 'a' : 'p'}` : pad(x))

  return (
    <>
      <button type="button" onClick={show} className="press flex h-12 w-full items-center gap-3 rounded-2xl bg-surface-2 px-4 text-left text-[16px]">
        <Clock size={18} className="text-accent" />
        <span className="num flex-1 font-semibold">{formatTime(value || '18:00', h12)}</span>
        <span className="text-[13px] text-muted">Change</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <div className="num mb-4 text-center text-[44px] font-bold leading-none">{formatTime(`${pad(h)}:${pad(m)}`, h12)}</div>
        <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-muted">Hour</div>
        <div className="grid grid-cols-6 gap-1.5">
          {Array.from({ length: 24 }, (_, x) => (
            <button key={x} type="button" onClick={() => setH(x)} aria-pressed={h === x}
              className={cx('num h-11 rounded-xl text-[15px] font-semibold', h === x ? 'bg-accent text-accent-ink' : 'bg-surface-2')}>{hourLabel(x)}</button>
          ))}
        </div>
        <div className="mb-1.5 mt-4 text-[12px] font-semibold uppercase tracking-wider text-muted">Minute</div>
        <div className="grid grid-cols-6 gap-1.5">
          {Array.from({ length: 12 }, (_, i) => i * 5).map((x) => (
            <button key={x} type="button" onClick={() => setM(x)} aria-pressed={m === x}
              className={cx('num h-11 rounded-xl text-[15px] font-semibold', m === x ? 'bg-accent text-accent-ink' : 'bg-surface-2')}>:{pad(x)}</button>
          ))}
        </div>
        <Button size="lg" block className="mt-5" onClick={() => { onChange(`${pad(h)}:${pad(m)}`); setOpen(false) }}>Set {formatTime(`${pad(h)}:${pad(m)}`, h12)}</Button>
      </Sheet>
    </>
  )
}

const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) }
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(undefined, { month: 'short' }))

/** Optional date as quick choices plus day / month / year dropdowns. Value is "YYYY-MM-DD" or "". */
export function DeadlineField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const quick = [{ label: 'None', v: '' }, { label: '4 weeks', v: addDays(28) }, { label: '8 weeks', v: addDays(56) }, { label: '12 weeks', v: addDays(84) }, { label: '6 months', v: addDays(182) }]
  const isQuick = quick.some((q) => q.v === value)
  const [custom, setCustom] = useState(!!value && !isQuick)
  const base = value ? new Date(`${value}T00:00:00`) : new Date(Date.now() + 56 * 864e5)
  const [y, mo, d] = [base.getFullYear(), base.getMonth(), base.getDate()]
  const thisYear = new Date().getFullYear()
  const daysIn = new Date(y, mo + 1, 0).getDate()
  const set = (ny: number, nm: number, nd: number) => onChange(iso(new Date(ny, nm, Math.min(nd, new Date(ny, nm + 1, 0).getDate()))))
  const sel = 'h-12 rounded-2xl bg-surface-2 px-3 text-[16px] outline-none'

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {quick.map((q) => (
          <button key={q.label} type="button" onClick={() => { setCustom(false); onChange(q.v) }}
            className={cx('h-9 rounded-full px-3.5 text-[13px] font-semibold', !custom && value === q.v ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-muted')}>{q.label}</button>
        ))}
        <button type="button" onClick={() => { setCustom(true); set(y, mo, d) }}
          className={cx('h-9 rounded-full px-3.5 text-[13px] font-semibold', custom ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-muted')}>Pick a date</button>
      </div>
      {custom && (
        <div className="mt-2 grid grid-cols-[1fr_1.3fr_1.3fr] gap-2">
          <select aria-label="Day" value={d} onChange={(e) => set(y, mo, Number(e.target.value))} className={sel}>
            {Array.from({ length: daysIn }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
          <select aria-label="Month" value={mo} onChange={(e) => set(y, Number(e.target.value), d)} className={sel}>
            {MONTHS.map((name, i) => <option key={i} value={i}>{name}</option>)}
          </select>
          <select aria-label="Year" value={y} onChange={(e) => set(Number(e.target.value), mo, d)} className={sel}>
            {[0, 1, 2, 3].map((k) => <option key={k} value={thisYear + k}>{thisYear + k}</option>)}
          </select>
        </div>
      )}
      {value && <div className="mt-1.5 px-1 text-[12px] text-muted">By {new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</div>}
    </div>
  )
}
