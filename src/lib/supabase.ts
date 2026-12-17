import { createClient } from '@supabase/supabase-js'

const recoveryAtLoad = /type=recovery/.test(window.location.hash + window.location.search)

// The publishable key is safe to ship in the browser: row-level security protects the data.
const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

// Captured before the client consumes the URL: a password-reset link lands here with type=recovery.
export const OPENED_FROM_RECOVERY_LINK = recoveryAtLoad

export const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
