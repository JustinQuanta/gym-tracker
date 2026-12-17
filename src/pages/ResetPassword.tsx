import { useState } from 'react'
import { Eye, EyeOff, KeyRound } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useStore } from '../lib/store'
import { Button, Field, Input } from '../components/ui'

/** Shown after opening a password-reset email link. */
export default function ResetPassword() {
  const { endRecovery } = useStore()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pw !== pw2) return setErr("The two passwords don't match.")
    setBusy(true); setErr('')
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) setErr(error.message)
    else { setDone(true); window.history.replaceState(null, '', window.location.pathname) }
  }

  return (
    <div className="pt-safe flex min-h-full flex-col px-6 pb-10">
      <div className="flex flex-1 flex-col justify-center py-10">
        <div className="mb-5 w-fit rounded-2xl bg-accent/15 p-3 text-accent"><KeyRound size={28} /></div>
        <h1 className="text-[30px] font-bold leading-tight">{done ? 'Password updated' : 'Set a new password'}</h1>
        <p className="mt-2 text-[15px] text-muted">{done
          ? "You're signed in on this browser. If you installed IronPair on your home screen, open it from there and sign in with your new password."
          : 'Choose a new password for your IronPair account.'}</p>
      </div>
      {done ? (
        <Button size="lg" block onClick={endRecovery}>Continue</Button>
      ) : (
        <form onSubmit={save} className="space-y-4">
          <Field label="New password">
            <div className="relative">
              <Input required type={show ? 'text' : 'password'} minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder="At least 6 characters" className="pr-12" />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted">{show ? <EyeOff size={20} /> : <Eye size={20} />}</button>
            </div>
          </Field>
          <Field label="Confirm new password"><Input required type={show ? 'text' : 'password'} minLength={6} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>
          {err && <div className="rounded-2xl bg-danger/15 px-4 py-3 text-[14px] text-danger">{err}</div>}
          <Button type="submit" size="lg" block disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</Button>
        </form>
      )}
    </div>
  )
}
