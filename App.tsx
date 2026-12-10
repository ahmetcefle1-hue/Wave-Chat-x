import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { dict } from './i18n'
import Auth from './Auth'
import Chat from './Chat'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [lang, setLang] = useState<'ar' | 'en'>('ar')
  const [online, setOnline] = useState(navigator.onLine)
  const t = dict[lang]
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    const net = () => setOnline(navigator.onLine)
    addEventListener('online', net); addEventListener('offline', net)
    return () => { data.subscription.unsubscribe(); removeEventListener('online', net); removeEventListener('offline', net) }
  }, [])
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr' }, [lang])
  return (
    <main className="flex h-dvh flex-col bg-white text-slate-900">
      <header className="flex justify-end gap-4 border-b border-slate-200 p-3">
        <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{lang === 'ar' ? 'English' : 'العربية'}</button>
        {session && <button onClick={() => supabase.auth.signOut()}>{t.logout}</button>}
      </header>
      {!online && <p className="bg-amber-100 p-2 text-center">{t.offline}</p>}
      {session ? <Chat key={session.user.id} me={session.user.id} t={t} /> : <Auth t={t} />}
    </main>
  )
}
