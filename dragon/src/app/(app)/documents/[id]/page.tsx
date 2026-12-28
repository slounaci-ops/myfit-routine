'use client'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Check, Copy, Download, FolderCheck, History, Mail, RefreshCw, Save, Send, Trash2 } from 'lucide-react'
import { Area, Badge, Button, Card, Empty, Failure, Field, Input, Loading, Modal, Notice, PageHead, Select, useAction, useUi } from '@/components/ui'
import { Rich } from '@/components/rich'
import { useMe } from '@/components/shell'
import { api, download, refresh, useApi } from '@/lib/api'
import type { Doc, DocVersion } from '@/lib/client-types'
import type { DocSection } from '@/lib/types'
import { TONES, isMailType, label } from '@/lib/constants'
import { toPlain } from '@/lib/richtext'
import { dateFr } from '@/lib/event'
type D = { document: Doc; versions: DocVersion[]; partner: { id: string; name: string; email: string } | null; recipients: string[]; warnings: string[] }
export default function Page() {
  const { id } = useParams<{ id: string }>(), router = useRouter(), { data, error, mutate } = useApi<D>(`/api/documents/${id}`), { can } = useMe(), { busy, run } = useAction(), { confirm, toast } = useUi()
  const [draft, setDraft] = useState<{ version: number; title: string; subject: string; sections: DocSection[] } | null>(null), [mode, setMode] = useState<'edit' | 'vue'>('edit'), [regen, setRegen] = useState<DocSection | null>(null), [ask, setAsk] = useState(''), [hist, setHist] = useState(false), [mail, setMail] = useState(false), [extra, setExtra] = useState<string[]>([])
  const doc = data?.document
  useEffect(() => { if (doc?.sections) setDraft((c) => (c?.version === doc.version ? c : { version: doc.version, title: doc.title, subject: doc.subject, sections: doc.sections! })) }, [doc])
  const dirty = !!draft && !!doc && draft.version === doc.version && (draft.title !== doc.title || draft.subject !== doc.subject || JSON.stringify(draft.sections) !== JSON.stringify(doc.sections))
  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h) }, [dirty])
  if (error) return <Failure error={error} />
  if (!data || !doc) return <Loading />
  if (!doc.sections) return <Card><Empty action={<a className="btn btn-or" href={`/api/files/${doc.fileId}`}>Ouvrir le fichier</a>}>Ce document est un fichier importé.</Empty></Card>
  if (!draft) return <Loading />
  const w = can('collaborateur'), s = can('sponsoring'), isMail = isMailType(doc.type) || doc.type === 'linkedin', plain = draft.sections.map((x) => (draft.sections.length > 1 ? `${x.title}\n\n` : '') + toPlain(x.content)).join('\n\n')
  const save = async () => { const { version: _, ...b } = draft; const ok = await run('save', async () => { await api(`/api/documents/${id}`, 'PATCH', b); await mutate(); refresh(); return true }, 'Nouvelle version enregistrée dans la fiche partenaire.'); if (ok) setExtra([]); return !!ok }
  const exp = async (f: string) => { if (dirty && !(await save())) return; await run(f, () => download(`/api/documents/${id}/export?format=${f}`)) }
  const redo = async (fn: () => Promise<{ id: string; warnings?: string[] }>, msg: string) => { if (dirty && !(await confirm({ title: 'Modifications non enregistrées', text: 'Elles seront perdues. Enregistrez-les d’abord si vous souhaitez les retrouver dans l’historique.', ok: 'Continuer sans enregistrer' }))) return; const r = await run('regen', fn, msg); if (r) { setDraft(null); setExtra(r.warnings ?? []); if (r.id !== id) router.push(`/documents/${r.id}`); await mutate(); refresh() } }
  const sent = async () => { if (dirty && !(await save())) return; if (!(await confirm({ title: 'Marquer comme envoyé ?', text: 'Confirmez uniquement si vous avez réellement envoyé ce message. L’application n’envoie rien : elle consigne l’envoi et propose des dates de relance.', ok: 'Marquer comme envoyé' }))) return; const r = await run('sent', () => api<{ followups: string[] }>(`/api/documents/${id}/sent`, 'POST')); if (r) { toast(r.followups.length ? `Envoi consigné. Relances proposées : ${r.followups.map((d) => dateFr(d)).join(', ')}.` : 'Envoi consigné.'); refresh() } }
  const warnings = [...new Set([...data.warnings, ...extra])]
  return <>
    {data.partner && <Link href={`/partenaires/${data.partner.id}`} className="lien">Fiche de {data.partner.name}</Link>}
    <div className="mt-2"><PageHead title={doc.title} sub={<>Version {doc.version}{doc.tone && `, ton ${label(TONES, doc.tone).toLowerCase()}`}, {doc.generatedBy === 'ia' ? 'rédigé par l’IA, à relire' : 'issu d’un modèle, à relire'} {doc.sentAt && <Badge ton="vert">Envoyé le {dateFr(doc.sentAt)}</Badge>}</>}>
      {w && <Button kind="or" busy={busy === 'save'} disabled={!dirty} icon={<Save size={17} />} onClick={() => void save()}>Enregistrer</Button>}</PageHead></div>
    <div className="mb-5 flex flex-wrap gap-2">
      <Button icon={<Copy size={17} />} onClick={() => navigator.clipboard.writeText(plain).then(() => toast('Texte copié.'), () => toast('Copie refusée par le navigateur.', true))}>Copier le texte</Button>
      {(isMail ? [['txt', 'Texte'], ['html', 'HTML'], ['docx', 'Word']] : [['pdf', 'PDF'], ['docx', 'Word'], ['html', 'HTML'], ['txt', 'Texte']]).map(([f, l]) => <Button key={f} busy={busy === f} icon={<Download size={17} />} onClick={() => void exp(f)}>{l}</Button>)}
      {isMailType(doc.type) && <Button icon={<Mail size={17} />} onClick={() => setMail(true)}>Ouvrir dans la messagerie</Button>}
      {s && !doc.sentAt && data.partner && <Button busy={busy === 'sent'} icon={<Send size={17} />} onClick={() => void sent()}>Marquer comme envoyé</Button>}
      {s && doc.type !== 'modele' && doc.partnerId && <Button busy={busy === 'regen'} icon={<RefreshCw size={17} />} onClick={() => void redo(() => api('/api/generate', 'POST', { partnerId: doc.partnerId, type: doc.type, tone: doc.tone }), 'Nouvelle version générée.')}>Générer une nouvelle version</Button>}
      <Button icon={<History size={17} />} onClick={() => setHist(true)}>Versions ({data.versions.length})</Button>
      {s && <Button aria-label="Supprimer le document" icon={<Trash2 size={17} />} onClick={async () => { if (await confirm({ title: 'Supprimer ce document ?', text: 'Toutes ses versions seront effacées.', ok: 'Supprimer', danger: true }) && await run('del', () => api(`/api/documents/${id}`, 'DELETE'), 'Document supprimé.')) { router.push(data.partner ? `/partenaires/${data.partner.id}` : '/bibliotheque'); refresh() } }} />}</div>
    {doc.partnerId && !dirty && <p className="mb-4 flex items-center gap-2 text-[14px] text-doux"><FolderCheck size={16} />Enregistré dans la fiche partenaire et dans la bibliothèque.</p>}
    {warnings.length > 0 && <div className="mb-5"><Notice><strong>À vérifier avant l’envoi</strong><ul className="mt-1 list-disc space-y-1 pl-5">{warnings.map((x) => <li key={x}>{x}</li>)}</ul></Notice></div>}
    <div role="group" aria-label="Affichage" className="mb-4 inline-flex rounded-md border border-filet-fort p-0.5">{([['edit', 'Modifier'], ['vue', isMail ? 'Aperçu' : 'Aperçu PDF']] as const).map(([k, l]) => <button key={k} aria-pressed={mode === k} className={`rounded px-4 py-1.5 font-semibold ${mode === k ? 'bg-or text-[#0d0d10]' : ''}`} onClick={async () => { if (k === 'vue' && dirty && !isMail && !(await save())) return; setMode(k) }}>{l}</button>)}</div>
    {mode === 'vue' ? isMail ? <Card title={draft.subject || undefined}>{draft.sections.map((x) => <Rich key={x.key} src={x.content} />)}</Card> : <iframe key={doc.version} title={`Aperçu de ${doc.title}`} src={`/api/documents/${id}/export?format=pdf&apercu=1`} className="h-[82vh] w-full rounded-lg border border-filet bg-white" />
      : <div className="grid gap-5"><Card><div className="grid gap-4 md:grid-cols-2"><Field label="Titre du document" className={isMailType(doc.type) ? '' : 'md:col-span-2'}><Input disabled={!w} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>{isMailType(doc.type) && <Field label="Objet du mail"><Input disabled={!w} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></Field>}</div></Card>
        {draft.sections.map((x, i) => <Card key={x.key} title={draft.sections.length > 1 ? x.title : undefined} actions={s && doc.type !== 'modele' && doc.partnerId && draft.sections.length > 1 && <Button small icon={<RefreshCw size={15} />} onClick={() => { setRegen(x); setAsk('') }}>Régénérer cette section</Button>}>
          <div className="grid gap-5 lg:grid-cols-2"><div>{draft.sections.length > 1 && <Field label="Titre" className="mb-3"><Input disabled={!w} value={x.title} onChange={(e) => setDraft({ ...draft, sections: draft.sections.map((y, k) => (k === i ? { ...y, title: e.target.value } : y)) })} /></Field>}<Area aria-label={`Contenu : ${x.title}`} disabled={!w} rows={Math.min(24, Math.max(6, x.content.split('\n').reduce((n, l) => n + 1 + Math.floor(l.length / 68), 1)))} value={x.content} onChange={(e) => setDraft({ ...draft, sections: draft.sections.map((y, k) => (k === i ? { ...y, content: e.target.value } : y)) })} /></div><div className="min-w-0 rounded-md bg-creux/60 px-5 py-4"><Rich src={x.content} /></div></div></Card>)}</div>}
    {regen && <Modal title={`Régénérer : ${regen.title}`} onClose={() => setRegen(null)} footer={<><Button onClick={() => setRegen(null)}>Annuler</Button><Button kind="or" onClick={() => { const k = regen.key; setRegen(null); void redo(() => api(`/api/documents/${id}/regenerate`, 'POST', { key: k, instruction: ask }), 'Section régénérée.') }}>Régénérer</Button></>}><Field label="Consigne pour l’IA (facultatif)" hint="Sans clé d’IA, la section est reconstruite à partir des informations actuelles de l’événement et du partenaire."><Area value={ask} placeholder="Insister sur la dimension belge, raccourcir…" onChange={(e) => setAsk(e.target.value)} /></Field></Modal>}
    {busy === 'regen' && <div role="status" className="fixed inset-x-0 bottom-6 z-20 mx-auto w-fit rounded-md bg-[#1d1d23] px-5 py-3 text-white shadow-lg">Rédaction en cours…</div>}
    {hist && <Modal title="Historique des versions" onClose={() => setHist(false)}><ul className="divide-y divide-filet">{data.versions.map((x) => <li key={x.id} className="flex items-center justify-between gap-3 py-3"><div><strong>Version {x.version}</strong><div>{x.reason}</div><div className="text-[14px] text-doux">{dateFr(x.createdAt)}, {x.author}</div></div>{x.version === doc.version ? <Badge ton="vert"><Check size={13} />Actuelle</Badge> : w && <Button small onClick={() => void redo(() => api(`/api/documents/${id}/versions`, 'POST', { version: x.version }), `Version ${x.version} restaurée.`).then(() => setHist(false))}>Restaurer</Button>}</li>)}</ul></Modal>}
    {mail && <MailModal subject={draft.subject} body={plain} recipients={data.recipients} onClose={() => setMail(false)} />}
  </>
}
function MailModal({ subject, body, recipients, onClose }: { subject: string; body: string; recipients: string[]; onClose: () => void }) {
  const [to, setTo] = useState(recipients[0] ?? ''), e = encodeURIComponent
  const links = [['Messagerie par défaut', `mailto:${e(to)}?subject=${e(subject)}&body=${e(body.replace(/\n/g, '\r\n'))}`], ['Gmail', `https://mail.google.com/mail/?view=cm&fs=1&to=${e(to)}&su=${e(subject)}&body=${e(body)}`], ['Outlook', `https://outlook.office.com/mail/deeplink/compose?to=${e(to)}&subject=${e(subject)}&body=${e(body)}`]]
  return <Modal title="Ouvrir dans la messagerie" onClose={onClose}><div className="grid gap-4"><Field label="Destinataire"><Input type="email" value={to} list="dest" onChange={(x) => setTo(x.target.value)} /></Field><datalist id="dest">{recipients.map((r) => <option key={r} value={r} />)}</datalist>{!recipients.length && <p className="text-doux">Aucune adresse enregistrée pour ce partenaire.</p>}<p>Un brouillon prérempli s’ouvre dans votre messagerie. Ajoutez vos pièces jointes, relisez, puis envoyez vous-même.</p><div className="flex flex-wrap gap-2">{links.map(([l, h], i) => <a key={l} className={`btn ${i ? 'btn-ligne' : 'btn-or'}`} href={h} target={i ? '_blank' : undefined} rel="noopener noreferrer">{l}</a>)}</div></div></Modal>
}
