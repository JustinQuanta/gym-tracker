import { TIERS, type StandardResult } from '../lib/strength'
import { kg } from '../lib/util'

export interface LadderMark { oneRm: number; color: string; name: string }

/** Tier ladder with your position marked (and your crew mates'). */
export function TierLadder({ std, oneRm, buddies = [] }: { std: StandardResult; oneRm: number; buddies?: LadderMark[] }) {
  const marks = buddies.filter((b) => b.oneRm > 0)
  const max = Math.max(std.thresholdsKg[4] * 1.15, oneRm * 1.05, ...marks.map((b) => b.oneRm * 1.05))
  const pos = (v: number) => `${Math.min(100, (v / max) * 100)}%`
  return (
    <div className="mt-3">
      <div className="relative h-3 rounded-full bg-gradient-to-r from-surface-3 via-accent/40 to-accent">
        {std.thresholdsKg.map((t, i) => <div key={i} className="absolute top-0 h-3 w-px bg-bg/70" style={{ left: pos(t) }} />)}
        {marks.map((b) => (
          <div key={b.name + b.color} className="absolute -top-1 h-5 w-5 -translate-x-1/2 rounded-full border-2 border-bg" style={{ left: pos(b.oneRm), background: b.color }} title={b.name} />
        ))}
        {oneRm > 0 && <div className="absolute -top-1.5 h-6 w-6 -translate-x-1/2 rounded-full border-[3px] border-bg bg-ink shadow" style={{ left: pos(oneRm) }} />}
      </div>
      <div className="relative mt-1.5 h-[52px] text-[10px] text-muted">
        {std.thresholdsKg.map((t, i) => (
          <div key={i} className="absolute -translate-x-1/2 text-center leading-tight" style={{ left: pos(t), top: i % 2 ? 24 : 0 }}>
            <div className="font-semibold">{TIERS[i]}</div>
            <div className="num">{kg(t, 0)}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
