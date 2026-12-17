import { useState } from 'react'
import { Copy, Share2, UserPlus, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useStore } from '../lib/store'
import { Button, Input } from './ui'

/** Create a crew (get an invite code) or join your buddy's crew with theirs. */
export default function CrewSetup({ onDone }: { onDone?: () => void }) {
  const { crews, refresh } = useStore()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const crew = crews[0]

  const create = async () => {
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('create_crew', { crew_name: 'Gym Crew' })
    if (error) setErr(error.message)
    await refresh(); setBusy(false)
  }
  const join = async () => {
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('join_crew', { code })
    if (error) setErr(error.message)
    else { await refresh(); onDone?.() }
    setBusy(false)
  }
  const share = async () => {
    const text = `Join my crew on IronPair 💪 Invite code: ${crew.invite_code}\n${window.location.origin + window.location.pathname}`
    if (navigator.share) await navigator.share({ text }).catch(() => {})
    else { await navigator.clipboard.writeText(text); alert('Invite copied') }
  }

  if (crew) {
    return (
      <div className="rounded-[20px] bg-surface p-5 text-center">
        <div className="text-[13px] font-medium text-muted">Your crew's invite code</div>
        <div className="num my-2 text-[40px] font-bold tracking-[0.2em] text-accent">{crew.invite_code}</div>
        <div className="mb-4 text-[13px] text-muted">Your buddy enters this code under Crew → Join.</div>
        <div className="flex gap-2">
          <Button variant="secondary" block onClick={() => navigator.clipboard.writeText(crew.invite_code)}><Copy size={16} />Copy</Button>
          <Button block onClick={share}><Share2 size={16} />Share invite</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="rounded-[20px] bg-surface p-5">
        <div className="mb-1 flex items-center gap-2 font-semibold"><Users size={18} className="text-accent" />Start a crew</div>
        <div className="mb-4 text-[14px] text-muted">Get an invite code to send to your gym buddy.</div>
        <Button block onClick={create} disabled={busy}>Create crew</Button>
      </div>
      <div className="rounded-[20px] bg-surface p-5">
        <div className="mb-1 flex items-center gap-2 font-semibold"><UserPlus size={18} className="text-buddy" />Join your buddy</div>
        <div className="mb-3 text-[14px] text-muted">Got a code? Enter it here.</div>
        <div className="flex gap-2">
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={6} className="num text-center tracking-[0.3em] uppercase" />
          <Button variant="secondary" onClick={join} disabled={busy || code.length < 6}>Join</Button>
        </div>
      </div>
      {err && <div className="rounded-2xl bg-danger/15 px-4 py-3 text-[14px] text-danger">{err}</div>}
    </div>
  )
}
