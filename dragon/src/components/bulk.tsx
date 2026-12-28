'use client'
import Link from 'next/link'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, Check, Download, Loader2, Minus } from 'lucide-react'
import { Button, Modal, useAction } from './ui'
import { api, download, refresh } from '@/lib/api'
import { docTypeLabel, isMailType } from '@/lib/constants'

export type Job = { partnerId: string; name: string; type: string; tone: string; templateId?: string; templateName?: string }
type Line = Job & { state: 'attente' | 'cours' | 'fait' | 'echec'; docId?: string; error?: string; warnings?: string[] }
const Ctx = createContext<(jobs: Job[]) => void>(null!)
/** Lance une génération groupée : un appel par document, progression visible et erreurs isolées. */
export const useBulk = () => useContext(Ctx)
export function BulkProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<Line[] | null>(null), stop = useRef(false), { busy, run } = useAction()
  const running = !!lines?.some((l) => l.state === 'attente' || l.state === 'cours')
  useEffect(() => { if (!running) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h) }, [running])
  const work = async (list: Line[], only: (l: Line) => boolean) => {
    stop.current = false; let cur = list
    const set = (i: number, p: Partial<Line>) => { cur = cur.map((l, k) => (k === i ? { ...l, ...p } : l)); setLines(cur) }
    const queue = list.map((l, i) => [l, i] as const).filter(([l]) => only(l)).map(([, i]) => i)
    const worker = async () => {
      for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
        if (stop.current) { set(i, { state: 'echec', error: 'Interrompu' }); continue }
        set(i, { state: 'cours', error: undefined })
        try { const { partnerId, type, tone, templateId } = cur[i]; const d = await api<{ id: string; warnings: string[] }>('/api/generate', 'POST', { partnerId, type, tone, templateId }); set(i, { state: 'fait', docId: d.id, warnings: d.warnings }) }
        catch (e) { set(i, { state: 'echec', error: (e as Error).message }) }
      }
    }
    await Promise.all([worker(), worker()]); refresh()
  }
  const start = (jobs: Job[]) => { const l = jobs.map((j) => ({ ...j, state: 'attente' as const })); setLines(l); void work(l, () => true) }
  const done = lines?.filter((l) => l.docId) ?? [], failed = lines?.filter((l) => l.state === 'echec') ?? []
  const zip = (formats: string[]) => run('zip', () => download('/api/documents/zip', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: done.map((d) => d.docId), formats }) }))
  return <Ctx.Provider value={start}>{children}
    {lines && <Modal wide title={running ? `Génération en cours : ${done.length} sur ${lines.length}` : `${done.length} document${done.length > 1 ? 's' : ''} prêt${done.length > 1 ? 's' : ''}`} onClose={() => { if (!running) setLines(null) }}
      footer={running ? <Button onClick={() => { stop.current = true }}>Interrompre après les documents en cours</Button> : <>{failed.length > 0 && <Button onClick={() => void work(lines, (l) => l.state === 'echec')}>Relancer les échecs</Button>}{done.length > 0 && <Button busy={busy === 'zip'} onClick={() => zip(['docx'])} icon={<Download size={17} />}>ZIP Word</Button>}{done.length > 0 && <Button kind="or" busy={busy === 'zip'} onClick={() => zip(done.every((d) => isMailType(d.type)) ? ['txt'] : ['pdf'])} icon={<Download size={17} />}>{done.every((d) => isMailType(d.type)) ? 'ZIP des textes' : 'ZIP des PDF'}</Button>}</>}>
      <p className="mb-3 text-doux">Chaque document est classé dans la bibliothèque et dans la fiche du partenaire. Aucun mail n’est envoyé.</p>
      <ul className="divide-y divide-filet">{lines.map((l, i) => <li key={i} className="flex flex-wrap items-center gap-3 py-3">
        <span className="shrink-0">{l.state === 'cours' ? <Loader2 size={19} className="animate-spin text-or-texte" /> : l.state === 'fait' ? <Check size={19} className="text-vert" /> : l.state === 'echec' ? <AlertTriangle size={19} className="text-rouge" /> : <Minus size={19} className="text-doux" />}</span>
        <div className="min-w-0 flex-1"><div className="font-semibold">{l.name}</div><div className="text-[14px] text-doux">{l.error ?? (l.templateName || docTypeLabel(l.type))}{l.warnings?.length ? ` — ${l.warnings.length} point${l.warnings.length > 1 ? 's' : ''} à vérifier` : ''}</div></div>
        {l.docId && <Link href={`/documents/${l.docId}`} target={running ? '_blank' : undefined} onClick={() => { if (!running) setLines(null) }} className="btn btn-ligne btn-petit">Prévisualiser</Link>}
      </li>)}</ul></Modal>}
  </Ctx.Provider>
}
