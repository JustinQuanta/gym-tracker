import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Button, Field, Input, Segmented } from '../components/ui'

export default function Auth() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setMsg(null)
    const redirect = window.location.origin + window.location.pathname
    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email, password, options: { data: { display_name: name.trim() }, emailRedirectTo: redirect },
      })
      if (error) setMsg({ kind: 'error', text: error.message })
      else if (!data.session) setMsg({ kind: 'info', text: 'Check your inbox to confirm your email, then come back and sign in.' })
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setMsg({ kind: 'error', text: error.message === 'Email not confirmed' ? 'Confirm your email first (check your inbox).' : error.message })
    }
    setBusy(false)
  }

  const reset = async () => {
    if (!email) return setMsg({ kind: 'error', text: 'Enter your email first.' })
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname })
    setMsg(error ? { kind: 'error', text: error.message } : { kind: 'info', text: 'Password reset link sent.' })
  }

  return (
    <div className="pt-safe flex min-h-full flex-col px-6 pb-10">
      <div className="flex flex-1 flex-col justify-center py-10">
        <img src="./icon.svg" alt="" className="mb-6 h-16 w-16 rounded-2xl" />
        <h1 className="text-[34px] font-bold leading-tight tracking-tight">Lift together.<br /><span className="text-accent">Get stronger.</span></h1>
        <p className="mt-3 text-[15px] text-muted">Log every set, get a smart target for next session, and see how you stack up against your buddy and lifters worldwide.</p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <Segmented value={mode} onChange={(v) => { setMode(v); setMsg(null) }} options={[{ value: 'signin', label: 'Sign in' }, { value: 'signup', label: 'Create account' }]} />
        {mode === 'signup' && (
          <Field label="Your name"><Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Justin" autoComplete="name" /></Field>
        )}
        <Field label="Email"><Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" autoComplete="email" inputMode="email" /></Field>
        <Field label="Password"><Input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></Field>
        {msg && <div className={`rounded-2xl px-4 py-3 text-[14px] ${msg.kind === 'error' ? 'bg-danger/15 text-danger' : 'bg-accent/15 text-accent'}`}>{msg.text}</div>}
        <Button type="submit" size="lg" block disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</Button>
        {mode === 'signin' && <button type="button" onClick={reset} className="w-full text-center text-[14px] text-muted">Forgot password?</button>}
      </form>
    </div>
  )
}
