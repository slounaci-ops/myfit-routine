import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Button, Card, EmptyState, Field, inputClass, PageHeader, SectionTitle, Segmented, Sheet } from '../components/ui'
import { db } from '../db/db'
import { computeTargets } from '../engine/targets'
import { useProfile } from '../hooks/data'
import { totalsOf } from '../lib/actions'
import { addDays, dayKey, formatShortDate, fromDayKey } from '../lib/dates'
import { parseDecimal } from '../lib/format'

const axis = { tick: { fontSize: 11, fill: 'var(--muted)' }, tickLine: false, axisLine: false } as const
const tip = { contentStyle: { borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13 }, cursor: { fill: 'var(--surface-2)' } }

export default function Progress() {
  const profile = useProfile()
  const [range, setRange] = useState<7 | 30>(7)
  const [wOpen, setWOpen] = useState(false)
  const from = dayKey(addDays(new Date(), -(range - 1)))
  const entries = useLiveQuery(() => db.entries.where('date').aboveOrEqual(from).toArray(), [from])
  const days = useLiveQuery(() => db.days.where('date').aboveOrEqual(from).toArray(), [from])
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), [])

  const data = useMemo(() => {
    if (!profile || !entries || !days) return []
    return Array.from({ length: range }, (_, i) => {
      const d = dayKey(addDays(new Date(), -(range - 1 - i)))
      const list = entries.filter((e) => e.date === d)
      const t = totalsOf(list)
      const day = days.find((x) => x.date === d)
      return {
        date: d,
        label: formatShortDate(fromDayKey(d)),
        kcal: list.length ? Math.round(t.kcal) : null,
        p: list.length ? Math.round(t.p) : null,
        target: computeTargets(profile, !!day?.training).kcal,
        eau: day?.waterMl ? Math.round(day.waterMl / 100) / 10 : null,
        laitiers: list.reduce((a, e) => a + (e.dairyCount ?? (e.dairy ? 1 : 0)), 0),
        logged: list.length > 0,
      }
    })
  }, [profile, entries, days, range])

  if (!profile || !entries || !weights) return null
  const logged = data.filter((d) => d.logged)
  const avg = (k: 'kcal' | 'p') => (logged.length ? Math.round(logged.reduce((a, d) => a + (d[k] ?? 0), 0) / logged.length) : 0)
  const t = computeTargets(profile)
  const proteinDays = logged.filter((d) => (d.p ?? 0) >= t.p * 0.85).length
  const dairyOk = profile.dairyMode === 'limiter' ? logged.filter((d) => d.laitiers <= profile.dairyMax).length : null

  return (
    <main className="pb-nav px-5">
      <PageHeader title="Progrès" subtitle="Des tendances, jamais de jugement" />
      <Segmented
        value={range}
        onChange={setRange}
        options={[
          { value: 7, label: '7 jours' },
          { value: 30, label: '30 jours' },
        ]}
      />
      {!logged.length ? (
        <div className="mt-4">
          <EmptyState title="Pas encore de données" text="Notez vos repas dans « Aujourd’hui » : vos tendances apparaîtront ici." />
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Stat label="Jours notés" value={`${logged.length}/${range}`} />
            <Stat label="Moyenne / jour" value={profile.showKcal ? `${avg('kcal')} kcal` : `${Math.round((avg('kcal') / t.kcal) * 100)} %`} />
            <Stat label="Protéines moyennes" value={`${avg('p')} g`} />
            <Stat label="Jours protéines ✓" value={`${proteinDays}/${logged.length}`} />
            {dairyOk !== null && <Stat label="Jours laitiers maîtrisés" value={`${dairyOk}/${logged.length}`} />}
          </div>

          <SectionTitle>Énergie par jour</SectionTitle>
          <Card className="h-56 p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 5" />
                <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
                <YAxis {...axis} />
                <Tooltip {...tip} formatter={(v) => [`${v} kcal`, 'Énergie']} />
                <ReferenceLine y={t.kcal} stroke="var(--lavender)" strokeDasharray="5 4" />
                <Bar dataKey="kcal" fill="var(--sage-strong)" radius={[8, 8, 3, 3]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <p className="mt-1.5 text-xs text-muted">Ligne pointillée : votre repère ({t.kcal} kcal). Les jours au-dessus ou en dessous s’équilibrent naturellement.</p>

          <SectionTitle>Protéines</SectionTitle>
          <Card className="h-48 p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
                <YAxis {...axis} />
                <Tooltip {...tip} formatter={(v) => [`${v} g`, 'Protéines']} />
                <ReferenceLine y={t.p} stroke="var(--lavender)" strokeDasharray="5 4" />
                <Bar dataKey="p" fill="var(--sand)" radius={[8, 8, 3, 3]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          {data.some((d) => d.eau) && (
            <>
              <SectionTitle>Hydratation (litres)</SectionTitle>
              <Card className="h-44 p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                    <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
                    <YAxis {...axis} />
                    <Tooltip {...tip} formatter={(v) => [`${v} L`, 'Eau']} />
                    <ReferenceLine y={profile.waterGoalMl / 1000} stroke="var(--sage-strong)" strokeDasharray="5 4" />
                    <Bar dataKey="eau" fill="var(--lavender)" radius={[8, 8, 3, 3]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </Card>
            </>
          )}
        </>
      )}

      <SectionTitle action={<Button size="sm" variant="soft" icon={<Plus size={15} />} onClick={() => setWOpen(true)}>Ajouter</Button>}>Poids (facultatif)</SectionTitle>
      {weights.length ? (
        <>
          <Card className="h-48 p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weights.map((w) => ({ ...w, label: formatShortDate(fromDayKey(w.date)) }))} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
                <YAxis {...axis} domain={['dataMin - 2', 'dataMax + 2']} />
                <Tooltip {...tip} formatter={(v) => [`${v} kg`, 'Poids']} />
                <Line type="monotone" dataKey="kg" stroke="var(--sage-strong)" strokeWidth={3} dot={{ r: 3.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
          <div className="mt-2 space-y-1.5">
            {[...weights].reverse().slice(0, 5).map((w) => (
              <div key={w.date} className="flex items-center justify-between rounded-2xl bg-surface px-4 py-2 text-sm shadow-soft">
                <span>{formatShortDate(fromDayKey(w.date))}</span>
                <span className="flex items-center gap-2 font-semibold">
                  {w.kg.toLocaleString('fr-FR')} kg
                  <button type="button" aria-label="Supprimer" onClick={() => db.weights.delete(w.date)} className="p-1 text-muted">
                    <Trash2 size={14} />
                  </button>
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted">Entièrement facultatif. Le poids n’est qu’un indicateur parmi d’autres : énergie, sommeil et force comptent tout autant.</p>
      )}
      <WeightSheet open={wOpen} onClose={() => setWOpen(false)} />
    </main>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-3.5">
      <p className="font-display text-xl font-semibold">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </Card>
  )
}

function WeightSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [date, setDate] = useState(dayKey())
  const [kg, setKg] = useState('')
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Poids"
      footer={
        <Button
          block
          size="lg"
          disabled={!parseDecimal(kg)}
          onClick={async () => {
            await db.weights.put({ date, kg: parseDecimal(kg)! })
            setKg('')
            onClose()
          }}
        >
          Enregistrer
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-3 pb-2">
        <Field label="Date">
          <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Poids (kg)">
          <input className={inputClass} inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  )
}
