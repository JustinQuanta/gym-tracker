import { useState } from 'react'
import { useStore } from '../lib/store'
import { Button, Field, Input, Segmented } from '../components/ui'
import CrewSetup from '../components/CrewSetup'
import type { Sex } from '../lib/types'
import { cx } from '../lib/util'

const COLORS = ['#C6F432', '#5AC8FA', '#FF9F0A', '#FF6B9A', '#BF8CFF', '#34D399']

export default function Onboarding() {
  const { me, updateProfile } = useStore()
  const [step, setStep] = useState(0)
  const [name, setName] = useState(me?.display_name ?? '')
  const [sex, setSex] = useState<Sex>('male')
  const [birth, setBirth] = useState('')
  const [bw, setBw] = useState('')
  const [goal, setGoal] = useState(2)
  const [color, setColor] = useState(me?.color ?? COLORS[0])

  const finish = () =>
    updateProfile({
      display_name: name.trim() || 'Lifter', sex, birth_year: birth ? parseInt(birth) : null,
      bodyweight_kg: parseFloat(bw), weekly_goal: goal, color,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    })

  return (
    <div className="pt-safe flex min-h-full flex-col px-6 pb-10">
      <div className="mt-4 flex gap-1.5">
        {[0, 1, 2].map((i) => <div key={i} className={cx('h-1 flex-1 rounded-full', i <= step ? 'bg-accent' : 'bg-surface-3')} />)}
      </div>

      {step === 0 && (
        <div className="mt-8 flex flex-1 flex-col">
          <h1 className="text-[28px] font-bold">About you</h1>
          <p className="mt-1 text-[15px] text-muted">Used to compare your lifts with strength standards for your size, sex and age.</p>
          <div className="mt-6 space-y-4">
            <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field group label="Sex (for strength standards)">
              <Segmented value={sex} onChange={setSex} options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Bodyweight (kg)"><Input inputMode="decimal" type="number" value={bw} onChange={(e) => setBw(e.target.value)} placeholder="80" /></Field>
              <Field label="Birth year"><Input inputMode="numeric" type="number" value={birth} onChange={(e) => setBirth(e.target.value)} placeholder="1995" /></Field>
            </div>
            <Field group label="Your colour">
              <div className="flex gap-3">
                {COLORS.map((c) => (
                  <button key={c} onClick={() => setColor(c)} className={cx('h-9 w-9 rounded-full', color === c && 'ring-2 ring-white ring-offset-2 ring-offset-bg')} style={{ background: c }} />
                ))}
              </div>
            </Field>
          </div>
          <div className="flex-1" />
          <Button size="lg" block className="mt-8" disabled={!bw || !name.trim()} onClick={() => setStep(1)}>Continue</Button>
        </div>
      )}

      {step === 1 && (
        <div className="mt-8 flex flex-1 flex-col">
          <h1 className="text-[28px] font-bold">Weekly goal</h1>
          <p className="mt-1 text-[15px] text-muted">How many sessions a week are you committing to? Hit it every week to build a streak.</p>
          <div className="mt-8 grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => setGoal(n)}
                className={cx('press flex aspect-square flex-col items-center justify-center rounded-2xl', goal === n ? 'bg-accent text-accent-ink' : 'bg-surface text-ink')}>
                <div className="text-[26px] font-bold">{n}</div>
                <div className="text-[11px] opacity-70">/ week</div>
              </button>
            ))}
          </div>
          <div className="flex-1" />
          <div className="flex gap-3">
            <Button variant="secondary" size="lg" onClick={() => setStep(0)}>Back</Button>
            <Button size="lg" block onClick={() => setStep(2)}>Continue</Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="mt-8 flex flex-1 flex-col">
          <h1 className="text-[28px] font-bold">Train with your buddy</h1>
          <p className="mt-1 mb-6 text-[15px] text-muted">Link up to compare lifts, see each other's PRs and get notified when they train. You can do this later in the Crew tab.</p>
          <CrewSetup />
          <div className="flex-1" />
          <Button size="lg" block className="mt-8" onClick={finish}>Let's lift</Button>
        </div>
      )}
    </div>
  )
}
