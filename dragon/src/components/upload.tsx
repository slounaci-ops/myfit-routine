'use client'
import { useState } from 'react'
import { Button, Field, Input, Modal, Select, useAction } from './ui'
import { api, refresh, useApi } from '@/lib/api'
import type { Partner, Status } from '@/lib/client-types'
import { FOLDERS } from '@/lib/constants'
export function UploadModal({ partnerId, onClose }: { partnerId?: string; onClose: () => void }) {
  const { data: ps } = useApi<Partner[]>(partnerId ? null : '/api/data/partners'), { data: st } = useApi<Status>('/api/status'), [f, setF] = useState<File | null>(null), [v, setV] = useState({ folder: 'contrats', title: '', partnerId: partnerId ?? '' }), { busy, run } = useAction()
  const go = () => run('u', async () => { const b = new FormData(); b.set('file', f!); Object.entries(v).forEach(([k, x]) => b.set(k, x)); await api('/api/documents', 'POST', b); refresh(); onClose() }, 'Document importé.')
  return <Modal title="Importer un document" onClose={onClose} footer={<><Button onClick={onClose}>Annuler</Button><Button kind="or" busy={busy === 'u'} disabled={!f} onClick={() => void go()}>Importer</Button></>}><div className="grid gap-4"><Field label="Fichier" hint={`PDF, Word, Excel, PowerPoint, image, texte ou ZIP. ${st?.maxUploadMb ?? 15} Mo au maximum.`}><input type="file" className="champ" onChange={(e) => { const x = e.target.files?.[0] ?? null; setF(x); if (x && !v.title) setV({ ...v, title: x.name.replace(/\.[^.]+$/, '') }) }} /></Field><Field label="Titre"><Input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field><Field label="Dossier"><Select options={FOLDERS} value={v.folder} onChange={(e) => setV({ ...v, folder: e.target.value })} /></Field>{!partnerId && <Field label="Partenaire"><Select empty="Aucun (document général)" options={(ps ?? []).map((p) => [p.id, p.name] as const)} value={v.partnerId} onChange={(e) => setV({ ...v, partnerId: e.target.value })} /></Field>}</div></Modal>
}
