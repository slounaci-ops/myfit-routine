'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Send, X } from 'lucide-react'
import { Button, useAction, useUi } from './ui'
import { useBulk } from './bulk'
import { Rich } from './rich'
import { api, refresh } from '@/lib/api'
import type { AssistantAction, AssistantReply } from '@/lib/assistant'

type Msg = { role: 'user' | 'assistant'; text: string; actions?: (AssistantAction & { state?: 'fait' | 'ignore' })[] }
const IDEAS = ['Quels partenaires dois-je contacter aujourd’hui ?', 'Combien me manque-t-il pour financer le week-end ?', 'Quels sponsors pourraient prendre en charge l’hôtel ?', 'Génère un dossier de sponsoring pour Decathlon', 'Trouve-moi des entreprises de sécurité dans la région lilloise']
const KEY = 'dragon-assistant'
export function Assistant({ onClose }: { onClose: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>(() => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') } catch { return [] } }), [text, setText] = useState('')
  const end = useRef<HTMLDivElement>(null), router = useRouter(), bulk = useBulk(), { busy, run } = useAction(), { confirm, toast } = useUi()
  useEffect(() => { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-30))); end.current?.scrollIntoView({ block: 'end' }) }, [msgs])
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose() }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [onClose])
  const send = async (q: string) => {
    if (!q.trim() || busy) return
    const next: Msg[] = [...msgs, { role: 'user', text: q.trim() }]; setMsgs(next); setText('')
    const r = await run('chat', () => api<AssistantReply>('/api/assistant', 'POST', { messages: next.slice(-20).map(({ role, text }) => ({ role, text: text.slice(0, 7900) || '…' })) }))
    if (r) setMsgs([...next, { role: 'assistant', text: r.text, actions: r.actions }]); else { setMsgs(msgs); setText(q) }
  }
  const mark = (m: number, a: number, state: 'fait' | 'ignore') => setMsgs((l) => l.map((x, i) => (i === m ? { ...x, actions: x.actions?.map((y, k) => (k === a ? { ...y, state } : y)) } : x)))
  const exec = async (a: AssistantAction, m: number, i: number) => {
    if (a.kind === 'delete' && !(await confirm({ title: 'Supprimer cette fiche ?', text: `${a.label}. Ses contacts, documents et échanges seront effacés.`, ok: 'Supprimer', danger: true }))) return
    if (a.kind === 'research') { mark(m, i, 'fait'); router.push(`/recherche?noms=${encodeURIComponent(a.names.join('|'))}`); if (innerWidth < 1024) onClose(); return }
    if (a.kind === 'leads') { mark(m, i, 'fait'); router.push(`/recherche?pistes=${encodeURIComponent(a.query)}&nombre=${a.count}`); if (innerWidth < 1024) onClose(); return }
    if (a.kind === 'generate') { mark(m, i, 'fait'); bulk(a.partners.map((p) => ({ partnerId: p.id, name: p.name, type: a.type, tone: a.tone }))); return }
    const ok = await run(`a${m}-${i}`, async () => {
      if (a.kind === 'create') for (const it of a.items) await api('/api/data/partners', 'POST', it)
      if (a.kind === 'status') await api(`/api/data/partners/${a.partnerId}`, 'PATCH', { status: a.status })
      if (a.kind === 'followup') await api(`/api/data/partners/${a.partnerId}`, 'PATCH', { nextFollowup: a.date })
      if (a.kind === 'delete') await api(`/api/data/partners/${a.partnerId}`, 'DELETE')
      return true
    })
    refresh()
    if (ok) { mark(m, i, 'fait'); toast('Action effectuée.') }
  }
  return <aside aria-label="Assistant" className="fixed inset-y-0 right-0 z-30 flex w-full max-w-[430px] flex-col border-l border-filet bg-carte shadow-2xl">
    <header className="flex items-center justify-between border-b border-filet py-3 pr-3 pl-5"><h2 className="text-[22px]">Assistant</h2><div className="flex gap-1">{msgs.length > 0 && <Button kind="nu" small onClick={() => setMsgs([])}>Effacer</Button>}<Button kind="nu" aria-label="Fermer l’assistant" onClick={onClose} icon={<X size={20} />} /></div></header>
    <div className="flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
      {!msgs.length && <div><p className="mb-3 text-doux">Je réponds à partir de vos données. Toute modification attend votre confirmation.</p><div className="flex flex-col items-start gap-2">{IDEAS.map((x) => <button key={x} onClick={() => void send(x)} className="rounded-md border border-filet-fort px-3 py-2 text-left hover:bg-creux">{x}</button>)}</div></div>}
      {msgs.map((m, i) => <div key={i} className={m.role === 'user' ? 'ml-8 rounded-md bg-creux px-4 py-2.5' : ''}>{m.role === 'user' ? m.text : <Rich src={m.text} />}
        {m.actions?.map((a, k) => <div key={k} className="mt-2 rounded-md border border-or p-3"><div className="font-semibold">{a.label}</div>{a.state ? <div className="text-[14px] text-doux">{a.state === 'fait' ? 'Confirmée' : 'Ignorée'}</div> : <div className="mt-2 flex gap-2"><Button small kind={a.kind === 'delete' ? 'rouge' : 'or'} busy={busy === `a${i}-${k}`} onClick={() => void exec(a, i, k)}>Confirmer</Button><Button small onClick={() => mark(i, k, 'ignore')}>Ignorer</Button></div>}</div>)}</div>)}
      {busy === 'chat' && <p role="status" className="animate-pulse text-doux">Réponse en préparation…</p>}<div ref={end} />
    </div>
    <form className="flex gap-2 border-t border-filet p-4" onSubmit={(e) => { e.preventDefault(); void send(text) }}><input autoFocus aria-label="Votre demande" className="champ" value={text} onChange={(e) => setText(e.target.value)} placeholder="Votre demande" maxLength={2000} /><Button type="submit" kind="or" aria-label="Envoyer la demande" busy={busy === 'chat'} disabled={!text.trim()} icon={<Send size={18} />} /></form>
  </aside>
}
