import { useEffect, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from 'react'
import { ChevronLeft, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { cx } from '../lib/util'

export function Screen({ title, back, right, children, large = true }: { title?: ReactNode; back?: boolean | string; right?: ReactNode; children: ReactNode; large?: boolean }) {
  const nav = useNavigate()
  return (
    <div className="min-h-full pb-28">
      <header className="pt-safe sticky top-0 z-20 bg-bg/85 backdrop-blur-xl">
        <div className="flex h-11 items-center gap-2 px-4">
          {back && (
            <button className="press -ml-2 flex items-center text-accent" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}>
              <ChevronLeft size={26} /> <span className="text-[15px]">Back</span>
            </button>
          )}
          {!large && <h1 className="flex-1 truncate text-center text-[17px] font-semibold">{title}</h1>}
          {large && <div className="flex-1" />}
          <div className="flex items-center gap-2">{right}</div>
        </div>
        {large && title && <h1 className="px-4 pb-2 text-[32px] font-bold tracking-tight">{title}</h1>}
      </header>
      <div className="px-4">{children}</div>
    </div>
  )
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx('rounded-[20px] bg-surface p-4', onClick && 'press cursor-pointer', className)}>
      {children}
    </div>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-end justify-between px-1">
      <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted">{children}</h2>
      {action}
    </div>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'md' | 'lg' | 'sm'; block?: boolean }
export function Button({ variant = 'primary', size = 'md', block, className, ...p }: BtnProps) {
  return (
    <button
      {...p}
      className={cx(
        'press inline-flex items-center justify-center gap-2 rounded-full font-semibold disabled:opacity-40',
        size === 'lg' && 'h-14 px-6 text-[17px]',
        size === 'md' && 'h-11 px-5 text-[15px]',
        size === 'sm' && 'h-8 px-3 text-[13px]',
        variant === 'primary' && 'bg-accent text-accent-ink',
        variant === 'secondary' && 'bg-surface-2 text-ink',
        variant === 'ghost' && 'text-accent',
        variant === 'danger' && 'bg-danger/15 text-danger',
        block && 'w-full',
        className,
      )}
    />
  )
}

/** Labelled form row. Use `group` when it holds several buttons rather than one input, so the label doesn't attach to the first button. */
export function Field({ label, hint, children, group }: { label: string; hint?: ReactNode; children: ReactNode; group?: boolean }) {
  const body = (
    <>
      <div className="mb-1.5 px-1 text-[13px] font-medium text-muted">{label}</div>
      {children}
      {hint && <div className="mt-1 px-1 text-[12px] text-dim">{hint}</div>}
    </>
  )
  return group ? <div role="group" aria-label={label} className="block">{body}</div> : <label className="block">{body}</label>
}

export function Input(p: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx('h-12 w-full rounded-2xl bg-surface-2 px-4 text-[16px] outline-none placeholder:text-dim focus:ring-2 focus:ring-accent/60', p.className)} />
}

export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-full bg-surface-2 p-1">
      {options.map((o) => (
        <button key={String(o.value)} onClick={() => onChange(o.value)}
          className={cx('h-8 flex-1 rounded-full text-[13px] font-semibold transition', value === o.value ? 'bg-surface-3 text-ink shadow' : 'text-muted')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Sheet({ open, onClose, title, children, full }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; full?: boolean }) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50">
      <div className="animate-fade absolute inset-0 bg-black/60" onClick={onClose} />
      <div className={cx('animate-sheet pb-safe absolute inset-x-0 bottom-0 flex flex-col rounded-t-[28px] bg-surface', full ? 'top-10' : 'max-h-[88vh]')}>
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-surface-3" />
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <div className="text-[18px] font-bold">{title}</div>
          <button className="press rounded-full bg-surface-2 p-1.5 text-muted" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-4">{children}</div>
      </div>
    </div>
  )
}

export function Avatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  const initials = name.split(/\s+/).map((s) => s[0]).join('').slice(0, 2).toUpperCase()
  return (
    <div className="flex shrink-0 items-center justify-center rounded-full font-bold text-accent-ink"
      style={{ width: size, height: size, background: color, fontSize: size * 0.4 }}>
      {initials}
    </div>
  )
}

export function Ring({ value, max, size = 64, stroke = 7, color = 'var(--color-accent)', children }: { value: number; max: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.min(1, max ? value / max : 0)
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--color-surface-3)" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  )
}

export function Bar({ value, max, color = 'var(--color-accent)' }: { value: number; max: number; color?: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-3">
      <div className="h-full rounded-full" style={{ width: `${Math.min(100, max ? (value / max) * 100 : 0)}%`, background: color, transition: 'width .6s ease' }} />
    </div>
  )
}

export function Empty({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-surface-2 p-4 text-muted">{icon}</div>
      <div className="text-[17px] font-semibold">{title}</div>
      <div className="mt-1 text-[14px] text-muted">{body}</div>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Pill({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ background: `color-mix(in srgb, ${color ?? 'var(--color-accent)'} 16%, transparent)`, color: color ?? 'var(--color-accent)' }}>
      {children}
    </span>
  )
}
