'use client'
import { useState } from 'react'
import { Plus, SlidersHorizontal, Trash2 } from 'lucide-react'
import { Area, Badge, Button, Field, Input, Modal, NumInput, Select, prioTon, useAction, useUi } from './ui'
import { api, refresh, useApi } from '@/lib/api'
import type { DocListItem, Task } from '@/lib/client-types'
import { EVENT_CATEGORIES, PRIORITIES, TASK_STATUSES, label } from '@/lib/constants'
import { dateFr, today } from '@/lib/event'
export function TaskForm({ task, partnerId, category, onClose }: { task?: Task; partnerId?: string | null; category?: string; onClose: () => void }) {
  const { data: docs } = useApi<DocListItem[]>('/api/documents'), { busy, run } = useAction(), pid = task?.partnerId ?? partnerId ?? null
  const [v, setV] = useState({ title: task?.title ?? '', category: task?.category ?? category ?? '', assignee: task?.assignee ?? '', dueDate: task?.dueDate ?? '', priority: task?.priority ?? 'moyenne', status: task?.status ?? 'a_faire', progress: task?.progress ?? 0, comment: task?.comment ?? '', documentId: task?.documentId ?? '' })
  const set = (p: Partial<typeof v>) => setV({ ...v, ...p })
  const save = () => run('s', async () => {
    const all = { ...v, progress: Math.min(100, Math.max(0, Math.round(v.progress))) }
    if (task) {
      const old = task as unknown as Record<string, unknown>
      const diff = Object.fromEntries(Object.entries(all).filter(([k, x]) => x !== (old[k] ?? '')))
      if (Object.keys(diff).length) await api(`/api/data/tasks/${task.id}`, 'PATCH', diff)
    } else await api('/api/data/tasks', 'POST', { ...all, partnerId: pid, position: 900 })
    refresh(); onClose()
  }, 'Tâche enregistrée.')
  return <Modal title={task ? 'Détail de la tâche' : 'Nouvelle tâche'} onClose={onClose} footer={<><Button onClick={onClose}>Annuler</Button><Button kind="or" busy={busy === 's'} disabled={!v.title.trim()} onClick={() => void save()}>Enregistrer</Button></>}><div className="grid gap-4 sm:grid-cols-2">
    <Field label="Tâche" className="sm:col-span-2"><Input value={v.title} onChange={(e) => set({ title: e.target.value })} /></Field>{!pid && <Field label="Catégorie" className="sm:col-span-2"><Select options={EVENT_CATEGORIES.map((c) => [c, c] as const)} empty="Sans catégorie" value={v.category} onChange={(e) => set({ category: e.target.value })} /></Field>}
    <Field label="Responsable"><Input value={v.assignee} onChange={(e) => set({ assignee: e.target.value })} /></Field><Field label="Date limite"><Input type="date" value={v.dueDate} onChange={(e) => set({ dueDate: e.target.value })} /></Field><Field label="Priorité"><Select options={PRIORITIES} value={v.priority} onChange={(e) => set({ priority: e.target.value })} /></Field><Field label="Statut"><Select options={TASK_STATUSES} value={v.status} onChange={(e) => set({ status: e.target.value, progress: e.target.value === 'terminee' ? 100 : v.progress === 100 ? 0 : v.progress })} /></Field>
    <Field label="Avancement (%)"><NumInput value={v.progress} onChange={(progress) => set({ progress })} /></Field><Field label="Document associé"><Select empty="Aucun" options={(docs ?? []).filter((d) => !pid || !d.partnerId || d.partnerId === pid).map((d) => [d.id, d.title] as const)} value={v.documentId} onChange={(e) => set({ documentId: e.target.value })} /></Field><Field label="Commentaire" className="sm:col-span-2"><Area value={v.comment} onChange={(e) => set({ comment: e.target.value })} /></Field></div></Modal>
}
export function TaskList({ tasks, partnerId, category, editable }: { tasks: Task[]; partnerId?: string; category?: string; editable: boolean }) {
  const [form, setForm] = useState<Task | true | null>(null), { run } = useAction(), { confirm } = useUi(), [local, setLocal] = useState<Record<string, boolean>>({})
  const toggle = async (t: Task, on: boolean) => { setLocal((l) => ({ ...l, [t.id]: on })); await run(t.id, () => api(`/api/data/tasks/${t.id}`, 'PATCH', { status: on ? 'terminee' : 'a_faire' })); await refresh(); setLocal((l) => { const { [t.id]: _, ...r } = l; return r }) }
  return <><ul className="divide-y divide-filet">{tasks.map((t) => { const done = local[t.id] ?? t.status === 'terminee', late = !done && !!t.dueDate && t.dueDate < today(); return <li key={t.id} className="flex items-center gap-3 py-2"><label className="flex min-w-0 flex-1 items-center gap-3 py-1"><input type="checkbox" disabled={!editable} checked={done} onChange={(e) => void toggle(t, e.target.checked)} /><span className={done ? 'text-doux line-through decoration-1' : ''}>{t.title}</span></label>
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 text-[14px] text-doux max-sm:max-w-[42%]">{t.assignee && <span>{t.assignee}</span>}{t.dueDate && <span className={late ? 'font-semibold text-rouge' : ''}>{late ? 'En retard : ' : ''}{dateFr(t.dueDate)}</span>}{!done && ['en_cours', 'bloquee'].includes(t.status) && <Badge ton={t.status === 'bloquee' ? 'rouge' : 'bleu'}>{label(TASK_STATUSES, t.status)}{t.progress > 0 && ` ${t.progress} %`}</Badge>}{!done && t.priority === 'haute' && <Badge ton={prioTon('haute')}>Haute</Badge>}
      {editable && <><Button small kind="nu" aria-label={`Détail : ${t.title}`} icon={<SlidersHorizontal size={16} />} onClick={() => setForm(t)} />{!t.stepKey && <Button small kind="nu" aria-label={`Supprimer : ${t.title}`} icon={<Trash2 size={16} />} onClick={async () => { if (await confirm({ title: 'Supprimer cette tâche ?', text: t.title, ok: 'Supprimer', danger: true })) { await run('d', () => api(`/api/data/tasks/${t.id}`, 'DELETE'), 'Tâche supprimée.'); refresh() } }} />}</>}</div></li> })}</ul>
    {editable && <Button small className="mt-3" icon={<Plus size={16} />} onClick={() => setForm(true)}>Ajouter une tâche</Button>}{form && <TaskForm task={form === true ? undefined : form} partnerId={partnerId} category={category} onClose={() => setForm(null)} />}</>
}
