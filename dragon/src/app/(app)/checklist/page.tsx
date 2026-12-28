'use client'
import Link from 'next/link'
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Card, Empty, Failure, Input, Loading, PageHead, Progress, Select, Tabs } from '@/components/ui'
import { TaskList } from '@/components/tasks'
import { useMe } from '@/components/shell'
import { useApi } from '@/lib/api'
import type { Partner, Task } from '@/lib/client-types'
import { EVENT_CATEGORIES, TASK_STATUSES } from '@/lib/constants'
import { today } from '@/lib/event'
const pct = (l: Task[]) => (l.length ? Math.round(l.reduce((s, t) => s + (t.status === 'terminee' ? 100 : t.progress), 0) / l.length) : 0)
export default function Page() {
  const t = useApi<Task[]>('/api/data/tasks?partnerId=aucun'), p = useApi<Partner[]>('/api/data/partners'), { can } = useMe(), [tab, setTab] = useState('event'), [f, setF] = useState({ statut: '', q: '' })
  if (t.error ?? p.error) return <Failure error={(t.error ?? p.error)!} retry={() => { void t.mutate(); void p.mutate() }} />
  if (!t.data || !p.data) return <Loading />
  const cats = [...EVENT_CATEGORIES, ...new Set(t.data.map((x) => x.category).filter((c) => !EVENT_CATEGORIES.includes(c)))], late = t.data.filter((x) => x.status !== 'terminee' && x.dueDate && x.dueDate < today()).length
  const ps = p.data.filter((x) => x.kind === 'entreprise' && !x.archived && x.name.toLowerCase().includes(f.q.toLowerCase())).sort((a, b) => b.progress - a.progress || b.scoreTotal - a.scoreTotal)
  return <><PageHead title="Checklist" /><Tabs value={tab} onChange={setTab} tabs={[['event', 'Événement'], ['partners', 'Partenaires']]} />
    {tab === 'event' ? <><div className="mb-5 grid items-center gap-4 sm:grid-cols-[1fr_220px]"><div><div className="mb-1">Tâches terminées : {t.data.filter((x) => x.status === 'terminee').length} sur {t.data.length}{late > 0 && <span className="font-semibold text-rouge">, {late} en retard</span>}</div><Progress value={pct(t.data)} label="Avancement général" /></div><Select aria-label="Filtrer par statut" empty="Tous les statuts" options={TASK_STATUSES} value={f.statut} onChange={(e) => setF({ ...f, statut: e.target.value })} /></div>
      <div className="grid gap-2">{cats.map((c) => { const all = t.data!.filter((x) => x.category === c), l = all.filter((x) => !f.statut || x.status === f.statut); if (f.statut && !l.length) return null; return <details key={c || 'autres'} open={f.statut ? true : undefined} className="carte group"><summary className="flex list-none items-center gap-3 px-5 py-3.5"><ChevronRight size={18} className="shrink-0 transition-transform group-open:rotate-90" /><h2 className="flex-1 text-[19px]">{c || 'Autres tâches'}</h2><span className="text-[14px] text-doux">{all.filter((x) => x.status === 'terminee').length}/{all.length}</span><div className="w-32 max-sm:hidden"><Progress value={pct(all)} label={c} /></div></summary><div className="px-5 pb-4"><TaskList tasks={l} category={c} editable={can('collaborateur')} /></div></details> })}</div></>
      : <><Input aria-label="Filtrer les partenaires" placeholder="Nom de l’entreprise" className="mb-4 max-w-sm" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} /><Card pad={false}>{ps.length ? <ul className="divide-y divide-filet pb-1">{ps.map((x) => <li key={x.id}><Link href={`/partenaires/${x.id}`} className="grid grid-cols-[1fr_minmax(110px,240px)] items-center gap-4 px-5 py-3 hover:bg-creux/60"><span className="truncate font-semibold">{x.name}</span><Progress value={x.progress} label={x.name} /></Link></li>)}</ul> : <Empty>Aucun partenaire ne correspond.</Empty>}</Card><p className="mt-3 text-[14px] text-doux">Ouvrez une fiche, onglet « Checklist », pour cocher les étapes ou ajouter une tâche.</p></>}</>
}
