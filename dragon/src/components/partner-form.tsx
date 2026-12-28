'use client'
import { useState } from 'react'
import { Area, Button, Field, Input, Modal, NumInput, Select, useAction, useUi } from './ui'
import { api, ApiError, refresh, useApi } from '@/lib/api'
import type { Offer, Partner } from '@/lib/client-types'
import { CATEGORIES, PARTNERSHIP_TYPES, PRIORITIES, STATUSES } from '@/lib/constants'

const TEXT = ['name', 'category', 'kind', 'sector', 'groupName', 'siren', 'website', 'address', 'postalCode', 'city', 'country', 'phone', 'email', 'contactPage', 'marketingDept', 'communicationDept', 'sponsoringDept', 'contactSource', 'verifiedAt', 'sportsHistory', 'strategy', 'relevance', 'pitch', 'partnershipType', 'request', 'counterparts', 'offerId', 'priority', 'status', 'owner', 'nextAction', 'firstContactAt', 'lastFollowupAt', 'nextFollowup', 'notes'] as const
type V = Record<(typeof TEXT)[number], string> & { amountRequested: number; inKindRequested: number }
const init = (p?: Partner): V => ({ ...Object.fromEntries(TEXT.map((k) => [k, (p?.[k] as string) ?? ''])), category: p?.category || 'entreprise', kind: p?.kind ?? 'entreprise', partnershipType: p?.partnershipType ?? 'financier', priority: p?.priority ?? 'moyenne', status: p?.status ?? 'a_rechercher', amountRequested: p?.amountRequested ?? 0, inKindRequested: p?.inKindRequested ?? 0 }) as V

export function PartnerForm({ partner, onClose, onSaved }: { partner?: Partner; onClose: () => void; onSaved?: (id: string) => void }) {
  const [v, setV] = useState(() => init(partner)), { busy, run } = useAction(), { confirm } = useUi(), { data: offers } = useApi<Offer[]>('/api/data/offers')
  const set = (p: Partial<V>) => setV((c) => ({ ...c, ...p }))
  const I = (k: (typeof TEXT)[number], l: string, p: React.InputHTMLAttributes<HTMLInputElement> = {}) => <Field label={l}><Input {...p} value={v[k]} onChange={(e) => set({ [k]: e.target.value })} /></Field>
  const A = (k: (typeof TEXT)[number], l: string, hint?: string, rows = 3) => <Field label={l} hint={hint}><Area rows={rows} value={v[k]} onChange={(e) => set({ [k]: e.target.value })} /></Field>
  const save = () => run('save', async () => {
    const before = init(partner), body = partner ? Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== before[k as keyof V])) : v
    let r: { id: string }
    try { r = await api(partner ? `/api/data/partners/${partner.id}` : '/api/data/partners', partner ? 'PATCH' : 'POST', body) }
    catch (e) {
      if (!(e instanceof ApiError) || e.status !== 409 || !(await confirm({ title: 'Entreprise peut-être déjà enregistrée', text: `${e.message} Créer tout de même une nouvelle fiche ?`, ok: 'Créer la fiche' }))) { if (e instanceof ApiError && e.status === 409) return; throw e }
      r = await api('/api/data/partners', 'POST', { ...body, force: true })
    }
    refresh(); onClose(); onSaved?.(r.id)
  }, partner ? 'Fiche enregistrée.' : 'Partenaire ajouté.')
  const g = 'grid gap-4 sm:grid-cols-2', H = ({ children }: { children: string }) => <h3 className="mt-7 mb-3 text-[19px] text-or-texte">{children}</h3>
  return <Modal wide title={partner ? `Modifier ${partner.name}` : 'Nouveau partenaire'} onClose={onClose} footer={<><Button onClick={onClose}>Annuler</Button><Button kind="or" busy={busy === 'save'} disabled={!v.name.trim()} onClick={() => void save()}>Enregistrer</Button></>}>
    <div className={g}>{I('name', 'Nom de l’entreprise', { required: true, autoFocus: !partner })}<Field label="Catégorie"><Select options={CATEGORIES} value={v.category} onChange={(e) => set({ category: e.target.value })} /></Field>{I('sector', 'Secteur d’activité')}{I('groupName', 'Groupe d’appartenance')}<Field label="Nature de la fiche"><Select options={[['entreprise', 'Entreprise identifiée'], ['piste', 'Piste de recherche (catégorie)']]} value={v.kind} onChange={(e) => set({ kind: e.target.value })} /></Field><Field label="Priorité"><Select options={PRIORITIES} value={v.priority} onChange={(e) => set({ priority: e.target.value })} /></Field></div>
    <H>Coordonnées professionnelles</H><div className={g}>{I('website', 'Site internet')}{I('contactPage', 'Page de contact')}{I('email', 'Email général', { type: 'email' })}{I('phone', 'Téléphone', { type: 'tel' })}{I('address', 'Adresse postale')}{I('postalCode', 'Code postal')}{I('city', 'Ville')}{I('country', 'Pays')}{I('marketingDept', 'Service marketing')}{I('communicationDept', 'Service communication')}{I('sponsoringDept', 'Service sponsoring ou partenariats')}{I('siren', 'SIREN')}{I('contactSource', 'Source des coordonnées')}{I('verifiedAt', 'Dernière vérification', { type: 'date' })}</div>
    <H>Partenariat recherché</H><div className={g}><Field label="Type de partenariat"><Select options={PARTNERSHIP_TYPES} value={v.partnershipType} onChange={(e) => set({ partnershipType: e.target.value })} /></Field><Field label="Offre de référence"><Select empty="Aucune" options={(offers ?? []).map((o) => [o.id, o.name] as const)} value={v.offerId} onChange={(e) => { const o = offers?.find((x) => x.id === e.target.value); set({ offerId: e.target.value, ...(o && o.price > 0 && !v.amountRequested && v.partnershipType !== 'nature' ? { amountRequested: o.price } : {}) }) }} /></Field><Field label="Montant financier demandé (€)"><NumInput value={v.amountRequested} onChange={(amountRequested) => set({ amountRequested })} /></Field><Field label="Valeur demandée en nature (€)"><NumInput value={v.inKindRequested} onChange={(inKindRequested) => set({ inKindRequested })} /></Field></div>
    <div className="mt-4 grid gap-4">{A('request', 'Demande précise', 'Reprise dans les documents après « Nous sollicitons ». Exemple : la prise en charge de deux billets Rio–Paris.', 2)}{A('counterparts', 'Contreparties proposées', 'Une par ligne. Vide : contreparties du secteur et de l’offre.')}{A('pitch', 'Arguments commerciaux')}{A('relevance', 'Pertinence pour l’événement')}{A('sportsHistory', 'Partenariats sportifs connus')}{A('strategy', 'Stratégie de communication')}</div>
    <p className="mt-3 text-[14px] text-doux">Les montants confirmés, encaissés et les économies réalisées se saisissent dans l’onglet « Contributions » de la fiche.</p>
    <H>Suivi</H><div className={g}><Field label="Statut"><Select options={STATUSES} value={v.status} onChange={(e) => set({ status: e.target.value })} /></Field>{I('owner', 'Responsable interne')}{I('nextAction', 'Prochaine action')}{I('nextFollowup', 'Prochaine relance', { type: 'date' })}{I('firstContactAt', 'Premier contact', { type: 'date' })}{I('lastFollowupAt', 'Dernière relance', { type: 'date' })}</div><div className="mt-4">{A('notes', 'Notes internes', 'Jamais reprises dans les documents adressés au partenaire.')}</div>
  </Modal>
}
