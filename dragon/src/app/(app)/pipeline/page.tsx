'use client'
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { CalendarClock, GripVertical } from 'lucide-react'
import { Badge, Failure, Input, Loading, PageHead, Select, prioTon, useAction } from '@/components/ui'
import { PartnerLogo } from '@/components/logo'
import { useMe } from '@/components/shell'
import { api, refresh, useApi } from '@/lib/api'
import type { Partner } from '@/lib/client-types'
import { CATEGORIES, PARTNERSHIP_TYPES, PRIORITIES, STATUSES, label, statusLabel } from '@/lib/constants'
import { dateFr, euro, today } from '@/lib/event'
export default function Page() {
  const { data, error, mutate } = useApi<Partner[]>('/api/data/partners'), { can } = useMe(), w = can('sponsoring'), { run } = useAction(), [drag, setDrag] = useState<Partner | null>(null), [f, setF] = useState({ q: '', cat: '' }), [col, setCol] = useState('a_rechercher')
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }), useSensor(KeyboardSensor))
  const list = useMemo(() => (data ?? []).filter((p) => p.kind === 'entreprise' && (!f.cat || p.category === f.cat) && p.name.toLowerCase().includes(f.q.toLowerCase())).sort((a, b) => b.scoreTotal - a.scoreTotal), [data, f])
  if (error) return <Failure error={error} retry={() => void mutate()} />
  if (!data) return <Loading />
  const move = async (id: string, status: string) => { const p = data.find((x) => x.id === id); if (!p || p.status === status) return; void mutate(data.map((x) => (x.id === id ? { ...x, status, archived: status === 'archive' } : x)), { revalidate: false }); await run('m', () => api(`/api/data/partners/${id}`, 'PATCH', { status }), `${p.name} : ${statusLabel(status)}`); refresh() }
  const end = (e: DragEndEvent) => { setDrag(null); if (e.over) void move(String(e.active.id), String(e.over.id)) }
  return <><PageHead title="Pipeline de prospection" sub={w ? 'Glissez une carte vers une autre colonne ou changez son statut dans la liste. Chaque changement est enregistré.' : undefined} />
    <div className="mb-4 grid gap-3 sm:grid-cols-[260px_300px]"><Input aria-label="Filtrer par nom" placeholder="Nom de l’entreprise" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} /><Select aria-label="Catégorie" empty="Toutes les catégories" options={CATEGORIES} value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })} /></div>
    <div className="mb-4 md:hidden"><Select aria-label="Colonne affichée" options={STATUSES.map(([k, l]) => [k, `${l} (${list.filter((p) => p.status === k).length})`] as const)} value={col} onChange={(e) => setCol(e.target.value)} /></div>
    <DndContext id="pipeline" sensors={sensors} onDragStart={(e) => setDrag(list.find((p) => p.id === e.active.id) ?? null)} onDragCancel={() => setDrag(null)} onDragEnd={end}>
      <div className="-mx-4 flex gap-3 px-4 pb-4 md:overflow-x-auto sm:-mx-7 sm:px-7">{STATUSES.map(([k, l]) => <Column key={k} id={k} title={l} hidden={col !== k} items={list.filter((p) => p.status === k)}>{(p) => <Item key={p.id} p={p} editable={w} onMove={(s) => void move(p.id, s)} />}</Column>)}</div>
      <DragOverlay>{drag && <div className="carte w-[264px] rotate-1 p-3 font-semibold shadow-xl">{drag.name}</div>}</DragOverlay></DndContext></>
}
function Column({ id, title, items, children, hidden }: { id: string; title: string; items: Partner[]; hidden: boolean; children: (p: Partner) => React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id }), ask = items.reduce((s, p) => s + p.amountRequested, 0)
  return <section ref={setNodeRef} aria-label={title} data-colonne={id} className={`flex w-full shrink-0 flex-col rounded-lg border md:flex md:w-[280px] ${hidden ? 'max-md:hidden' : ''} ${isOver ? 'border-or bg-or-voile' : 'border-filet bg-creux/50'}`}><header className="px-3 pt-3 pb-2"><div className="flex items-center justify-between"><h2 className="text-[18px]">{title}</h2><span className="text-doux tabular-nums">{items.length}</span></div>{ask > 0 && <div className="text-[14px] text-doux">{euro(ask)} sollicités</div>}</header><div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2 md:max-h-[68vh] md:overflow-y-auto">{items.map(children)}</div></section>
}
function Item({ p, editable, onMove }: { p: Partner; editable: boolean; onMove: (s: string) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: p.id, disabled: !editable }), late = p.nextFollowup && p.nextFollowup < today(), ok = p.cashConfirmed + p.inKindConfirmed
  return <article ref={setNodeRef} data-carte={p.name} className={`carte p-3 ${isDragging ? 'opacity-40' : ''}`}><div className="flex items-start gap-2.5"><PartnerLogo name={p.name} fileId={p.logoFileId} size={34} /><div className="min-w-0 flex-1"><Link href={`/partenaires/${p.id}`} className="leading-tight font-semibold hover:underline">{p.name}</Link><div className="text-[14px] text-doux">{label(PARTNERSHIP_TYPES, p.partnershipType)}</div></div>{editable && <button {...attributes} {...listeners} aria-label={`Déplacer ${p.name}`} className="-mt-1 -mr-1 grid size-9 cursor-grab touch-none place-items-center text-doux"><GripVertical size={18} /></button>}</div>
    <div className="mt-2 text-[14px]">{p.amountRequested > 0 && <div>Demandé : {euro(p.amountRequested)}</div>}{p.inKindRequested > 0 && <div>En nature : {euro(p.inKindRequested)}</div>}{ok > 0 && <div className="font-semibold text-vert">Confirmé : {euro(ok)}</div>}{p.nextAction && <div className="mt-1">{p.nextAction}</div>}{p.nextFollowup && <div className={`mt-1 flex items-center gap-1.5 ${late ? 'font-semibold text-rouge' : 'text-doux'}`}><CalendarClock size={15} />{late ? 'En retard : ' : ''}{dateFr(p.nextFollowup)}</div>}</div>
    <div className="mt-2 flex items-center justify-between gap-2"><Badge ton={prioTon(p.priority)}>{label(PRIORITIES, p.priority)}</Badge>{editable && <select aria-label={`Statut de ${p.name}`} className="max-w-[150px] rounded border border-filet bg-carte px-1.5 py-1 text-[14px]" value={p.status} onChange={(e) => onMove(e.target.value)}>{STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}</div></article>
}
