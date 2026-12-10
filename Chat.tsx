import { useCallback, useEffect, useRef, useState, FormEvent } from 'react'
import { supabase } from './supabase'
import { field, btn } from './Auth'
import type { T } from './i18n'
type Msg = { id: number; sender_id: string; body: string; created_at: string }
type Conv = { conversation_id: string; profiles: { username: string } }

export default function Chat({ me, t }: { me: string; t: T }) {
  const [convs, setConvs] = useState<Conv[]>([])
  const [active, setActive] = useState('')
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('conversation_members').select('conversation_id, profiles(username)').neq('user_id', me)
    if (error) setError(error.message); else setConvs(data as unknown as Conv[])
  }, [me])
  useEffect(() => {
    const ch = supabase.channel('members')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversation_members' }, load)
      .subscribe(() => load())
    return () => { supabase.removeChannel(ch) }
  }, [load])
  async function start(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const { data, error } = await supabase.rpc('start_chat', { other_username: String(new FormData(form).get('u')).trim() })
    setError(error?.message ?? '')
    if (!error) { form.reset(); setActive(data); load() }
  }
  return (
    <div className="flex min-h-0 flex-1">
      <aside className={`${active ? 'hidden md:block' : ''} w-full overflow-y-auto border-e border-slate-200 p-3 md:w-72`}>
        <form onSubmit={start} className="mb-3 flex gap-2">
          <input name="u" required placeholder={t.add} className={field} />
          <button className={btn}>{t.start}</button>
        </form>
        <p role="alert" className="text-red-700">{error}</p>
        {convs.map(c => (
          <button key={c.conversation_id} onClick={() => setActive(c.conversation_id)}
            className={`block w-full rounded-lg p-3 text-start ${active === c.conversation_id ? 'bg-indigo-100' : ''}`}>
            {c.profiles.username}
          </button>
        ))}
      </aside>
      {active ? <Thread key={active} id={active} me={me} t={t} back={() => setActive('')} />
        : <p className="m-auto hidden md:block">{t.pick}</p>}
    </div>
  )
}

function Thread({ id, me, t, back }: { id: string; me: string; t: T; back: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const merge = (add: Msg[]) => setMsgs(old => [...new Map([...old, ...add].map(m => [m.id, m])).values()].sort((a, b) => a.id - b.id))
  useEffect(() => {
    const ch = supabase.channel(`chat:${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` }, p => merge([p.new as Msg]))
      .subscribe(async status => {
        if (status !== 'SUBSCRIBED') return
        const { data, error } = await supabase.from('messages').select('*').eq('conversation_id', id).order('id', { ascending: false }).limit(100)
        if (error) setError(error.message); else merge(data)
      })
    return () => { supabase.removeChannel(ch) }
  }, [id])
  useEffect(() => { end.current?.scrollIntoView() }, [msgs])
  async function send(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    const { data, error } = await supabase.from('messages').insert({ conversation_id: id, body: text.trim() }).select().single()
    setError(error?.message ?? '')
    if (!error) { merge([data]); setText('') }
    setBusy(false)
  }
  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <button onClick={back} className="p-2 text-start underline md:hidden">{t.back}</button>
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
        {msgs.map(m => (
          <p key={m.id} dir="auto" className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 ${m.sender_id === me ? 'self-end bg-indigo-700 text-white' : 'self-start bg-slate-100'}`}>{m.body}</p>
        ))}
        <div ref={end} />
      </div>
      <p role="alert" className="px-3 text-red-700">{error}</p>
      <form onSubmit={send} className="flex gap-2 p-3">
        <input value={text} onChange={e => setText(e.target.value)} maxLength={4000} placeholder={t.type} className={field} />
        <button disabled={busy} className={btn}>{t.send}</button>
      </form>
    </section>
  )
}
