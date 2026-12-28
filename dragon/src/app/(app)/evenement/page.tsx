'use client'
import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { Area, Button, Card, Failure, Field, Input, Loading, Notice, NumInput, PageHead, Select, useAction, useUi } from '@/components/ui'
import { ImageField } from '@/components/image-field'
import { useMe } from '@/components/shell'
import { api, refresh, useApi } from '@/lib/api'
import { CONFIRMATIONS, eventDate, type EventInfo } from '@/lib/event'
import { VARIABLES } from '@/lib/merge'

export default function Page() {
  const { data, error, mutate } = useApi<EventInfo>('/api/settings/event'), [v, setV] = useState<EventInfo | null>(null), { busy, run } = useAction(), { can } = useMe(), { toast } = useUi(), ro = !can('organisateur')
  useEffect(() => { if (data) setV((c) => c ?? data) }, [data])
  const dirty = !!v && !!data && JSON.stringify(v) !== JSON.stringify(data)
  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h) }, [dirty])
  if (error) return <Failure error={error} retry={() => void mutate()} />
  if (!v) return <Loading />
  type S = { [K in keyof EventInfo]: EventInfo[K] extends string ? K : never }[keyof EventInfo]
  const set = (p: Partial<EventInfo>) => setV({ ...v, ...p })
  const T = (k: S, l: string, o: React.InputHTMLAttributes<HTMLInputElement> & { hint?: string; cls?: string } = {}) => { const { hint, cls, ...p } = o; return <Field key={k} label={l} hint={hint} className={cls}><Input disabled={ro} {...p} value={v[k] as string} onChange={(e) => set({ [k]: e.target.value })} /></Field> }
  const A = (k: S, l: string, rows = 6, hint?: string) => <Field key={k} label={l} hint={hint}><Area disabled={ro} rows={rows} value={v[k] as string} onChange={(e) => set({ [k]: e.target.value })} /></Field>
  const save = () => run('s', async () => { const r = await api<EventInfo>('/api/settings/event', 'PUT', v); setV(r); await mutate(r); refresh() }, 'Informations enregistrées. Les prochains documents les utiliseront.')
  const g = 'grid gap-4 sm:grid-cols-2'
  return <form onSubmit={(e) => { e.preventDefault(); void save() }}>
    <PageHead title="Informations générales" sub="Saisies une seule fois, ces informations alimentent tous les documents à venir. Les documents déjà générés ne changent pas.">{!ro && <Button type="submit" kind="or" busy={busy === 's'} disabled={!dirty} icon={<Save size={18} />}>Enregistrer</Button>}</PageHead>
    {v.confirmation !== 'confirme' && <div className="mb-5"><Notice>La venue de Lyoto Machida n’est pas confirmée par contrat. Les documents le précisent tant que le statut ci-dessous n’est pas « Confirmé par contrat ».</Notice></div>}
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Card title="Événement"><div className={g}>{T('nom', 'Nom de l’événement', { required: true, cls: 'sm:col-span-2' })}<Field label="Statut de confirmation"><Select disabled={ro} options={CONFIRMATIONS} value={v.confirmation} onChange={(e) => set({ confirmation: e.target.value as EventInfo['confirmation'] })} /></Field><Field label="Formule envisagée"><Select disabled={ro} options={[['samedi', 'Samedi uniquement (15 000 $)'], ['weekend', 'Samedi et dimanche (20 000 $)']]} value={v.formule} onChange={(e) => set({ formule: e.target.value as 'samedi' })} /></Field>{T('dateDebut', 'Date de début', { type: 'date' })}{T('dateFin', 'Date de fin', { type: 'date', min: v.dateDebut })}{T('periode', 'Période envisagée', { hint: `Affichée tant que la date est vide. Actuellement : ${eventDate(v)}.` })}{T('ville', 'Ville')}{T('region', 'Région et pays')}{T('salle', 'Nom de la salle')}{T('adresseLieu', 'Adresse du lieu', { cls: 'sm:col-span-2' })}<Field label="Participants prévus"><NumInput disabled={ro} value={v.participants} onChange={(participants) => set({ participants })} /></Field><Field label="Spectateurs prévus"><NumInput disabled={ro} value={v.spectateurs} onChange={(spectateurs) => set({ spectateurs })} /></Field><Field label="Objectif de sponsoring (€)"><NumInput disabled={ro} value={v.objectifSponsoring} onChange={(objectifSponsoring) => set({ objectifSponsoring })} /></Field><div className="self-end text-[14px] text-doux">Le budget détaillé se modifie dans « Budget et rentabilité ».</div></div></Card>
      <Card title="Organisation et responsable"><div className={g}>{T('structure', 'Structure organisatrice')}{T('statutJuridique', 'Statut juridique', { placeholder: 'Association loi 1901' })}{T('siret', 'SIRET', { inputMode: 'numeric' })}{T('site', 'Site internet')}{T('adresseStructure', 'Adresse de la structure', { cls: 'sm:col-span-2' })}{T('responsablePrenom', 'Prénom du responsable')}{T('responsableNom', 'Nom du responsable')}{T('responsableFonction', 'Fonction')}{T('telephone', 'Téléphone', { type: 'tel' })}{T('email', 'Adresse email', { type: 'email' })}{T('reseaux', 'Réseaux sociaux')}</div></Card>
      <Card title="Logos et signature"><div className="grid gap-5 sm:grid-cols-2"><ImageField disabled={ro} label="Logo de l’événement" value={v.logoEvenementId} onChange={(logoEvenementId) => set({ logoEvenementId })} /><ImageField disabled={ro} label="Logo de l’organisation" value={v.logoStructureId} onChange={(logoStructureId) => set({ logoStructureId })} /><ImageField disabled={ro} label="Image de signature" value={v.signatureId} onChange={(signatureId) => set({ signatureId })} /></div><p className="mt-4 text-[14px] text-doux">Images PNG ou JPEG. La signature apparaît sur les dossiers, lettres et conventions ; elle n’a pas la valeur d’une signature électronique qualifiée.</p></Card>
      <Card title="Variables de publipostage"><p className="mb-3 text-doux">Utilisables dans vos modèles personnels, rubrique « Documents et publipostage ».</p><ul className="flex flex-wrap gap-2">{VARIABLES.map(([k, l]) => <li key={k}><button type="button" title={`Copier : ${l}`} className="rounded bg-creux px-2 py-1 font-mono text-[13px] hover:bg-or-voile" onClick={() => navigator.clipboard.writeText(`{{${k}}}`).then(() => toast('Variable copiée.'), () => toast('Copie refusée par le navigateur.', true))}>{`{{${k}}}`}</button></li>)}</ul></Card>
      <Card title="Contenus réutilisés" className="xl:col-span-2"><p className="mb-4 text-doux">Mise en forme : « ### » pour un sous-titre, « - » pour une liste, « **texte** » pour du gras.</p><div className="grid gap-5 lg:grid-cols-2">{A('presentation', 'Présentation de l’événement', 9)}{A('presentationMachida', 'Présentation de Lyoto Machida', 9)}{A('programme', 'Programme', 9)}{A('objectifs', 'Objectifs', 9)}{A('zone', 'Zone géographique ciblée', 2)}</div></Card>
    </div>
    {dirty && !ro && <div className="sticky bottom-3 z-10 mt-5 flex items-center justify-between gap-3 rounded-lg bg-[#1d1d23] px-5 py-3 text-white shadow-lg"><span>Modifications non enregistrées</span><Button type="submit" kind="or" busy={busy === 's'}>Enregistrer</Button></div>}
  </form>
}
