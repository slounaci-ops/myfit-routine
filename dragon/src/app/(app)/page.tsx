'use client'
import Link from 'next/link'
import { CalendarClock, Plus } from 'lucide-react'
import { Badge, Card, Empty, Failure, Loading, PageHead } from '@/components/ui'
import { COL, Legend, Stack, Stat } from '@/components/charts'
import { useApi } from '@/lib/api'
import type { Agenda, FinanceData, Partner } from '@/lib/client-types'
import { CLOSED, STATUSES, statusRank } from '@/lib/constants'
import { dateFr, euro, eventDate, today, type EventInfo } from '@/lib/event'

export default function Page() {
  const f = useApi<FinanceData>('/api/finance'), p = useApi<Partner[]>('/api/data/partners'), a = useApi<Agenda[]>('/api/agenda'), e = useApi<EventInfo>('/api/settings/event')
  const error = f.error ?? p.error ?? a.error ?? e.error
  if (error) return <Failure error={error} retry={() => { void f.mutate(); void p.mutate(); void a.mutate(); void e.mutate() }} />
  if (!f.data || !p.data || !a.data || !e.data) return <Loading />
  const x = f.data.current, real = p.data.filter((q) => q.kind === 'entreprise'), now = today()
  const todo = a.data.filter((i) => i.status === 'a_faire' && i.date <= now && i.source !== 'event'), next = a.data.filter((i) => i.status === 'a_faire' && i.date > now).slice(0, 5)
  const target = e.data.objectifSponsoring, got = x.cashConfirmed + x.inKindConfirmed
  const counts = STATUSES.map(([k, l]) => [k, l, real.filter((q) => q.status === k).length] as const).filter(([, , n]) => n > 0), top = Math.max(1, ...counts.map((c) => c[2]))
  const best = real.filter((q) => !CLOSED.includes(q.status) && statusRank(q.status) < statusRank('mail_envoye')).sort((m, n) => n.scoreTotal - m.scoreTotal).slice(0, 6)
  return <>
    <PageHead title="Tableau de bord" sub={`${e.data.nom} — ${e.data.ville}, ${eventDate(e.data)}`}><Link href="/partenaires?nouveau=1" className="btn btn-or"><Plus size={18} />Ajouter un partenaire</Link></PageHead>
    <section className="mb-5 grid gap-x-10 gap-y-6 rounded-lg bg-[#0d0d10] p-6 text-white sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] dark:border dark:border-filet" style={{ ['--doux' as string]: '#b4b4bd', ['--g-reste' as string]: '#3a3a44', ['--g-or' as string]: '#a87a12' }}>
      <div><div className="text-[#b4b4bd]">Reste à financer, formule {f.data.formula === 'samedi' ? 'samedi' : 'week-end'}</div><div className="font-titre text-[clamp(48px,8vw,76px)] leading-none font-bold text-[#d8b45a]">{euro(x.toFinance)}</div><div className="mt-2 text-[#d9d9df]">sur un budget prévisionnel de {euro(x.budget)}</div></div>
      <div className="self-end"><div className="mb-3"><Legend items={[['Recettes financières prévues ou confirmées', COL.or], ['Prises en charge en nature', COL.bleu], ['Reste à financer', COL.reste]]} /></div>
        <Stack name="Financement du budget" height={26} max={Math.max(x.budget, x.budget + x.result)} segs={[{ label: 'recettes financières', value: x.cashConfirmed + x.ticketing + x.gala + x.other, color: COL.or }, { label: 'en nature', value: x.inKindConfirmed, color: COL.bleu }, { label: 'reste à financer', value: x.toFinance, color: COL.reste }]} />
        <p className="mt-4 text-[#d9d9df]">Objectif de sponsoring : {euro(got)} confirmés sur {euro(target)}{target > 0 ? ` (${Math.round((got / target) * 100)} %)` : ''}{x.inKindConfirmed > 0 ? `, dont ${euro(x.inKindConfirmed)} en nature` : ''}.</p></div>
    </section>
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Recettes financières" actions={<Link className="btn btn-nu btn-petit" href="/budget">Ouvrir le budget</Link>}><div className="grid grid-cols-2 gap-5 sm:grid-cols-3"><Stat label="Sponsoring sollicité" value={euro(x.cashRequested)} /><Stat label="Sponsoring confirmé" value={euro(x.cashConfirmed)} /><Stat label="Sponsoring encaissé" value={euro(x.cashReceived)} /><Stat label="Billetterie prévue" value={euro(x.ticketing)} /><Stat label="Contribution du gala" value={euro(x.gala)} /><Stat label="Trésorerie disponible" value={euro(x.treasury)} tone={x.treasury < 0 ? 'rouge' : undefined} /></div></Card>
      <Card title="Dépenses et économies en nature"><div className="grid grid-cols-2 gap-5 sm:grid-cols-3"><Stat label="Nature sollicitée" value={euro(x.inKindRequested)} /><Stat label="Économies confirmées" value={euro(x.inKindConfirmed)} /><Stat label="Économies réalisées" value={euro(x.inKindRealized)} /><Stat label="Dépenses engagées" value={euro(x.committed)} /><Stat label="Dépenses payées" value={euro(x.paid)} /><Stat label="Résultat prévisionnel" value={euro(x.result)} tone={x.result < 0 ? 'rouge' : 'vert'} /></div></Card>
      <Card title="Mes actions du jour" actions={<Link className="btn btn-nu btn-petit" href="/calendrier">Ouvrir le calendrier</Link>}>
        {todo.length ? <ul className="divide-y divide-filet">{todo.slice(0, 7).map((i) => <li key={i.source + i.id} className="flex items-center justify-between gap-3 py-2.5"><div className="min-w-0">{i.partnerId ? <Link className="font-semibold hover:underline" href={`/partenaires/${i.partnerId}`}>{i.title}</Link> : <span className="font-semibold">{i.title}</span>}<div className="text-[14px] text-doux">{dateFr(i.date)}{i.time && ` à ${i.time}`}</div></div>{i.late && <Badge ton="rouge">En retard</Badge>}</li>)}</ul> : <p className="text-doux">Aucune action à traiter aujourd’hui.</p>}
        {next.length > 0 && <><h3 className="mt-5 mb-1 text-[17px]">À venir</h3><ul>{next.map((i) => <li key={i.source + i.id} className="flex items-center gap-2 py-1"><CalendarClock size={16} className="shrink-0 text-doux" /><span className="text-doux">{dateFr(i.date)}</span><span className="truncate">{i.title}</span></li>)}</ul></>}
      </Card>
      <Card title="Prospects à activer en priorité" actions={<Link className="btn btn-nu btn-petit" href="/partenaires">Voir tous</Link>}>{best.length ? <ul className="divide-y divide-filet">{best.map((q) => <li key={q.id} className="flex items-center justify-between gap-3 py-2.5"><Link className="truncate font-semibold hover:underline" href={`/partenaires/${q.id}`}>{q.name}</Link><span className="shrink-0 text-doux tabular-nums">Score {q.scoreTotal}/100</span></li>)}</ul> : <Empty>Tous les prospects ont été contactés.</Empty>}</Card>
      <Card title="Prospection par statut" className="lg:col-span-2" actions={<Link className="btn btn-nu btn-petit" href="/pipeline">Ouvrir le pipeline</Link>}><ul className="space-y-2">{counts.map(([k, l, n]) => <li key={k} className="grid grid-cols-[minmax(0,170px)_1fr_32px] items-center gap-3" title={`${l} : ${n}`}><span className="truncate">{l}</span><span className="h-3.5 rounded-r-[4px]" style={{ width: `${(n / top) * 100}%`, minWidth: 3, background: COL.or }} /><span className="num">{n}</span></li>)}</ul></Card>
    </div></>
}
