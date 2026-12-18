import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, BellOff, Download, LogOut, Smartphone, Share, PlusSquare, Users, BookOpen } from 'lucide-react'
import { useStore } from '../lib/store'
import { supabase } from '../lib/supabase'
import { Button, Card, Field, Input, Screen, SectionTitle, Segmented } from '../components/ui'
import CrewSetup from '../components/CrewSetup'
import { TimeField } from '../components/Pickers'
import { disablePush, enablePush, pushState, sendTestPush, type PushState } from '../lib/push'
import { cx, DAYS, isIOS, isStandalone } from '../lib/util'
import type { Sex } from '../lib/types'

const COLORS = ['#C6F432', '#5AC8FA', '#FF9F0A', '#FF6B9A', '#BF8CFF', '#34D399']

export default function Settings() {
  const { me, updateProfile, crews, refresh, myWorkouts, exById, session } = useStore()
  const nav = useNavigate()
  const [name, setName] = useState(me!.display_name)
  const [bw, setBw] = useState(String(me!.bodyweight_kg ?? ''))
  const [birth, setBirth] = useState(String(me!.birth_year ?? ''))
  const [push, setPush] = useState<PushState | 'loading'>('loading')
  const [pushErr, setPushErr] = useState('')
  useEffect(() => { pushState().then(setPush) }, [])

  const togglePush = async () => {
    setPushErr('')
    try {
      if (push === 'on') { await disablePush(); setPush('off'); await updateProfile({ reminders_enabled: false }) }
      else { const s = await enablePush(); setPush(s); if (s === 'on') await updateProfile({ reminders_enabled: true, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }) }
    } catch (e) { setPushErr((e as Error).message) }
  }

  const exportCsv = () => {
    const rows = [['date', 'workout', 'exercise', 'set', 'type', 'weight_kg', 'reps', 'rpe']]
    for (const w of [...myWorkouts].reverse())
      for (const s of [...w.workout_sets].sort((a, b) => a.exercise_index - b.exercise_index || a.set_index - b.set_index))
        rows.push([w.started_at, w.name, exById[s.exercise_id]?.name ?? '', String(s.set_index + 1), s.set_type, String(s.weight_kg), String(s.reps), s.rpe ? String(s.rpe) : ''])
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `ironpair-workouts-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
  }

  const leave = async () => {
    if (!confirm('Leave this crew? You will stop seeing each other\'s workouts.')) return
    await supabase.from('crew_members').delete().eq('crew_id', crews[0].id).eq('user_id', me!.id)
    refresh()
  }

  return (
    <Screen title="Settings" back>
      <SectionTitle>Profile</SectionTitle>
      <Card className="space-y-4">
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && updateProfile({ display_name: name.trim() })} /></Field>
        <Field group label="Sex (for strength standards)">
          <Segmented value={me!.sex ?? 'male'} onChange={(v: Sex) => updateProfile({ sex: v })} options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Bodyweight (kg)"><Input type="number" inputMode="decimal" value={bw} onChange={(e) => setBw(e.target.value)} onBlur={() => parseFloat(bw) && updateProfile({ bodyweight_kg: parseFloat(bw) })} /></Field>
          <Field label="Birth year"><Input type="number" inputMode="numeric" value={birth} onChange={(e) => setBirth(e.target.value)} onBlur={() => updateProfile({ birth_year: birth ? parseInt(birth) : null })} /></Field>
        </div>
        <Field group label="Colour">
          <div className="flex gap-3">{COLORS.map((c) => <button key={c} onClick={() => updateProfile({ color: c })} className={cx('h-8 w-8 rounded-full', me!.color === c && 'ring-2 ring-white ring-offset-2 ring-offset-surface')} style={{ background: c }} />)}</div>
        </Field>
        <Field group label="Weekly goal (sessions)">
          <Segmented value={me!.weekly_goal} onChange={(v) => updateProfile({ weekly_goal: v })} options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))} />
        </Field>
        <Field group label="Barbell weights" hint={me!.plate_entry !== false ? 'Type the plates on one side; the app adds the bar (20 kg, change it per exercise in Progress). Totals are still what count.' : 'Type the full weight, bar included.'}>
          <Segmented value={me!.plate_entry !== false ? 'plates' : 'total'} onChange={(v) => updateProfile({ plate_entry: v === 'plates' })} options={[{ value: 'plates', label: 'Plates per side' }, { value: 'total', label: 'Total' }]} />
        </Field>
      </Card>

      <SectionTitle>Reminders</SectionTitle>
      <Card className="space-y-4">
        {push === 'needs-install' && <InstallHelp />}
        {push === 'unsupported' && <div className="text-[14px] text-muted">This browser doesn't support notifications. Install the app to your home screen in Chrome (Android) or Safari (iPhone).</div>}
        {push === 'denied' && <div className="text-[14px] text-gold">Notifications are blocked. Turn them on for this app in your phone's Settings → Notifications.</div>}
        {(push === 'on' || push === 'off') && (
          <>
            <div className="flex items-center gap-3">
              <div className={cx('rounded-xl p-2', push === 'on' ? 'bg-accent/15 text-accent' : 'bg-surface-2 text-muted')}>{push === 'on' ? <Bell size={18} /> : <BellOff size={18} />}</div>
              <div className="flex-1">
                <div className="font-semibold">Push notifications</div>
                <div className="text-[12px] text-muted">Gym-day reminders, a Friday nudge if you're behind on your weekly goal, and alerts when your buddy trains or sets a PR.</div>
              </div>
              <Button size="sm" variant={push === 'on' ? 'secondary' : 'primary'} onClick={togglePush}>{push === 'on' ? 'Turn off' : 'Turn on'}</Button>
            </div>
            {push === 'on' && (
              <>
                <Field group label="Gym days">
                  <div className="grid grid-cols-7 gap-1.5">
                    {DAYS.map((d, i) => {
                      const on = me!.reminder_days.includes(i)
                      return <button key={d} onClick={() => updateProfile({ reminder_days: on ? me!.reminder_days.filter((x) => x !== i) : [...me!.reminder_days, i].sort() })}
                        className={cx('press h-10 rounded-xl text-[12px] font-semibold', on ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-muted')}>{d}</button>
                    })}
                  </div>
                </Field>
                <Field group label="Reminder time" hint={`Time zone: ${me!.timezone}`}>
                  <TimeField title="Reminder time" value={me!.reminder_time.slice(0, 5)} onChange={(v) => updateProfile({ reminder_time: v, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })} />
                </Field>
                <Button variant="secondary" size="sm" onClick={() => sendTestPush().then(() => alert('Test sent. It should arrive in a few seconds.')).catch((e) => setPushErr(e.message))}>Send test notification</Button>
              </>
            )}
          </>
        )}
        {push === 'loading' && <div className="text-[14px] text-muted">Checking…</div>}
        {pushErr && <div className="text-[13px] text-danger">{pushErr}</div>}
      </Card>

      {!isStandalone() && push !== 'needs-install' && (<><SectionTitle>Install</SectionTitle><Card><InstallHelp /></Card></>)}

      <SectionTitle>Crew</SectionTitle>
      <CrewSetup />
      {crews[0] && <Button variant="ghost" block className="mt-2 text-danger" onClick={leave}><Users size={16} />Leave crew</Button>}

      <SectionTitle>Help</SectionTitle>
      <Button variant="secondary" block onClick={() => nav('/guide')}><BookOpen size={16} />How to use IronPair</Button>

      <SectionTitle>Data</SectionTitle>
      <Card className="space-y-2">
        <Button variant="secondary" block onClick={exportCsv}><Download size={16} />Export workouts (CSV)</Button>
        <Button variant="danger" block onClick={() => supabase.auth.signOut()}><LogOut size={16} />Sign out</Button>
        <div className="pt-1 text-center text-[12px] text-dim">Signed in as {session?.user.email}</div>
      </Card>
    </Screen>
  )
}

function InstallHelp() {
  return (
    <div className="space-y-2 text-[14px]">
      <div className="flex items-center gap-2 font-semibold"><Smartphone size={18} className="text-accent" />Add IronPair to your home screen</div>
      {isIOS() ? (
        <ol className="list-decimal space-y-1 pl-5 text-muted">
          <li>Open this page in <b className="text-ink">Safari</b>.</li>
          <li>Tap <Share size={14} className="inline" /> <b className="text-ink">Share</b>, then <PlusSquare size={14} className="inline" /> <b className="text-ink">Add to Home Screen</b>.</li>
          <li>Open IronPair from the home-screen icon. Reminders only work from there.</li>
        </ol>
      ) : (
        <ol className="list-decimal space-y-1 pl-5 text-muted">
          <li>Open this page in <b className="text-ink">Chrome</b>.</li>
          <li>Tap the <b className="text-ink">⋮ menu</b> → <b className="text-ink">Install app</b> (or Add to Home screen).</li>
        </ol>
      )}
    </div>
  )
}
