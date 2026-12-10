import { useState, FormEvent } from 'react'
import { supabase } from './supabase'
import type { T } from './i18n'
export const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900'
export const btn = 'rounded-lg bg-indigo-700 px-4 py-2 text-white disabled:opacity-50'

export default function Auth({ t }: { t: T }) {
  const [signup, setSignup] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setNote('')
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const cred = { email: f.email, password: f.password }
    const { data, error } = signup
      ? await supabase.auth.signUp({ ...cred, options: { data: { username: f.username.toLowerCase() } } })
      : await supabase.auth.signInWithPassword(cred)
    setNote(error ? error.message : signup && !data.session ? t.check : '')
    setBusy(false)
  }
  return (
    <form onSubmit={submit} className="m-auto flex w-full max-w-sm flex-col gap-3 p-6">
      <h1 className="text-3xl font-bold">WAVE CHAT X</h1>
      <p dir="ltr">ONE APP. INFINITE CONNECTIONS.</p>
      {signup && <input name="username" required pattern="[A-Za-z0-9_]{3,20}" placeholder={t.username} className={field} />}
      <input name="email" type="email" required placeholder={t.email} className={field} />
      <input name="password" type="password" required minLength={8} placeholder={t.password} className={field} />
      <button disabled={busy} className={btn}>{signup ? t.signup : t.login}</button>
      <p role="alert">{note}</p>
      <button type="button" className="underline" onClick={() => setSignup(!signup)}>{signup ? t.login : t.signup}</button>
    </form>
  )
}
