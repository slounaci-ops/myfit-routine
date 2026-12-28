'use client'
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, CircleHelp, Loader2, PencilLine, SearchX, X } from 'lucide-react'
import { ApiError } from '@/lib/api'
import type { FactStatus } from '@/lib/types'

type Kind = 'or' | 'ligne' | 'nu' | 'rouge'
export function Button({ kind = 'ligne', small, busy, icon, children, className = '', ...p }: { kind?: Kind; small?: boolean; busy?: boolean; icon?: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} disabled={p.disabled || busy} className={`btn btn-${kind} ${small ? 'btn-petit' : ''} ${children ? '' : 'btn-icone'} ${className}`}>{busy ? <Loader2 size={17} className="animate-spin" /> : icon}{children}</button>
}
export const Card = ({ title, actions, children, className = '', pad = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) => (
  <section className={`carte min-w-0 ${className}`}>
    {(title || actions) && <header className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-1"><h2 className="text-[21px]">{title}</h2>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</header>}
    <div className={pad ? 'px-5 pt-3 pb-5' : 'pt-2'}>{children}</div>
  </section>
)
export const PageHead = ({ title, children, sub }: { title: string; sub?: ReactNode; children?: ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><div className="min-w-0"><h1 className="text-[34px]">{title}</h1>{sub && <p className="mt-1 max-w-[70ch] text-doux">{sub}</p>}</div>{children && <div className="flex flex-wrap gap-2">{children}</div>}</header>
)
export function Field({ label, hint, children, className = '' }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return <label className={`block min-w-0 ${className}`}><span className="mb-1 block text-[14px] font-semibold">{label}</span>{children}{hint && <span className="mt-1 block text-[13.5px] text-doux">{hint}</span>}</label>
}
export const Input = ({ className = '', ...p }: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`champ ${className}`} />
export const Area = ({ className = '', ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={4} {...p} className={`champ resize-y ${className}`} />
export const Select = ({ options, empty, className = '', ...p }: { options: readonly (readonly [string, string, ...unknown[]])[]; empty?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...p} className={`champ ${className}`}>{empty !== undefined && <option value="">{empty}</option>}{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
)
/** Saisie numérique tolérante : virgule ou point, champ vide = 0. */
export function NumInput({ value, onChange, ...p }: { value: number; onChange: (n: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [t, setT] = useState(String(value).replace('.', ','))
  const parse = (s: string) => Number(s.replace(/\s/g, '').replace(',', '.')) || 0
  useEffect(() => { setT((cur) => (parse(cur) === value ? cur : String(value).replace('.', ','))) }, [value])
  return <input {...p} inputMode="decimal" value={t} onFocus={(e) => e.target.select()} onChange={(e) => { const v = e.target.value.replace(/[^\d,.\s-]/g, ''); setT(v); onChange(parse(v)) }} onBlur={() => setT(String(value).replace('.', ','))} className={`champ num ${p.className ?? ''}`} />
}
const TONS = { neutre: 'bg-creux text-encre', or: 'bg-or-voile text-or-texte', vert: 'bg-vert-voile text-vert', rouge: 'bg-rouge-voile text-rouge', bleu: 'bg-bleu-voile text-bleu' }
export type Ton = keyof typeof TONS
export const Badge = ({ ton = 'neutre', children, title }: { ton?: Ton; children: ReactNode; title?: string }) => <span title={title} className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap ${TONS[ton]}`}>{children}</span>
export const statusTon = (s: string): Ton => (['confirme', 'convention', 'accord'].includes(s) ? 'vert' : ['refuse', 'sans_reponse'].includes(s) ? 'rouge' : ['a_rechercher', 'archive'].includes(s) ? 'neutre' : s === 'a_relancer' ? 'or' : 'bleu')
export const prioTon = (s: string): Ton => (s === 'haute' ? 'rouge' : s === 'moyenne' ? 'or' : 'neutre')
export function FactBadge({ status }: { status?: FactStatus }) {
  if (!status) return null
  const m = { verifiee: ['vert', CheckCircle2, 'Vérifiée'], a_confirmer: ['or', CircleHelp, 'À confirmer'], non_trouvee: ['neutre', SearchX, 'Non trouvée'], manuel: ['bleu', PencilLine, 'Renseignée manuellement'] } as const
  const [ton, I, l] = m[status]
  return <Badge ton={ton}><I size={13} />{l}</Badge>
}
export const Progress = ({ value, label }: { value: number; label?: string }) => <div className="flex items-center gap-2" role="img" aria-label={`${label ?? 'Avancement'} : ${value} %`}><div className="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-creux"><div className="h-full rounded-full bg-or" style={{ width: `${value}%` }} /></div><span className="w-10 text-right text-[13px] text-doux tabular-nums">{value} %</span></div>
export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => <div className="px-5 py-8 text-center text-doux"><p className="mx-auto max-w-[52ch]">{children}</p>{action && <div className="mt-4 flex justify-center">{action}</div>}</div>
export const Notice = ({ ton = 'or', children }: { ton?: Ton; children: ReactNode }) => <div className={`flex gap-3 rounded-md px-4 py-3 ${TONS[ton]}`}><AlertTriangle size={19} className="mt-0.5 shrink-0" /><div className="min-w-0 text-encre">{children}</div></div>
export function Loading() { return <div role="status" className="space-y-3"><span className="sr-only">Chargement…</span>{[1, 2, 3].map((i) => <div key={i} className="carte h-28 animate-pulse" />)}</div> }
export const Failure = ({ error, retry }: { error: Error; retry?: () => void }) => <div className="carte"><Empty action={retry && <Button onClick={retry}>Réessayer</Button>}>{error.message}</Empty></div>
export function Tabs({ tabs, value, onChange }: { tabs: [string, string][]; value: string; onChange: (v: string) => void }) {
  return <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-filet">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)} className={`-mb-px border-b-2 px-4 py-2.5 font-semibold whitespace-nowrap ${value === k ? 'border-or text-encre' : 'border-transparent text-doux hover:text-encre'}`}>{l}</button>)}</div>
}
export function Modal({ title, onClose, children, wide, footer }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close() }, [])
  return <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }} className={`m-auto max-h-[92dvh] w-[calc(100vw-24px)] flex-col rounded-lg border border-filet bg-carte text-encre backdrop:bg-black/60 open:flex ${wide ? 'max-w-4xl' : 'max-w-xl'}`}>
    <header className="flex items-center justify-between gap-3 border-b border-filet px-5 py-3"><h2 id={id} className="text-[22px]">{title}</h2><Button kind="nu" aria-label="Fermer" onClick={onClose} icon={<X size={20} />} /></header>
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
    {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-filet px-5 py-3">{footer}</footer>}
  </dialog>
}

/* ---------- Messages et confirmations ---------- */
type Ask = { title: string; text: ReactNode; ok: string; danger?: boolean }
const Ctx = createContext<{ toast: (t: string, bad?: boolean) => void; confirm: (a: Ask) => Promise<boolean> }>(null!)
export const useUi = () => useContext(Ctx)
export function UiProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; text: string; bad?: boolean }[]>([]), [ask, setAsk] = useState<(Ask & { done: (b: boolean) => void }) | null>(null), n = useRef(0)
  const toast = useCallback((text: string, bad?: boolean) => { const id = ++n.current; setToasts((l) => [...l.slice(-2), { id, text, bad }]); setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), bad ? 9000 : 4500) }, [])
  const confirm = useCallback((a: Ask) => new Promise<boolean>((ok) => setAsk({ ...a, done: (b) => { setAsk(null); ok(b) } })), [])
  return <Ctx.Provider value={{ toast, confirm }}>{children}
    {ask && <Modal title={ask.title} onClose={() => ask.done(false)} footer={<><Button onClick={() => ask.done(false)}>Annuler</Button><Button kind={ask.danger ? 'rouge' : 'or'} onClick={() => ask.done(true)}>{ask.ok}</Button></>}><div>{ask.text}</div></Modal>}
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-4 z-50 flex flex-col items-center gap-2">{toasts.map((x) => <div key={x.id} className={`pointer-events-auto flex max-w-lg items-start gap-3 rounded-md px-4 py-3 text-white shadow-lg ${x.bad ? 'bg-[#7f1628]' : 'bg-[#1d1d23]'}`}>{x.bad ? <AlertTriangle size={19} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-[#d8b45a]" />}<span>{x.text}</span><button aria-label="Masquer le message" onClick={() => setToasts((l) => l.filter((y) => y.id !== x.id))}><X size={17} /></button></div>)}</div>
  </Ctx.Provider>
}
/** Exécute une action avec état de chargement et message d'erreur lisible. */
export function useAction() {
  const { toast } = useUi(), [busy, setBusy] = useState<string | null>(null)
  const run = useCallback(async <T,>(key: string, fn: () => Promise<T>, done?: string): Promise<T | undefined> => {
    setBusy(key)
    try { const r = await fn(); if (done) toast(done); return r } catch (e) { if (!(e instanceof ApiError) || e.status !== 401) toast(e instanceof Error ? e.message : 'Action impossible.', true); return undefined } finally { setBusy(null) }
  }, [toast])
  return { busy, run }
}
