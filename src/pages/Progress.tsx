import { CalendarCheck, ChevronLeft, ChevronRight, Clock, Flame, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChartCard, SimpleBar, SimpleLine } from '../components/Charts'
import { Card, cx, EmptyState, IconButton, inputClass, PageHeader, SectionTitle, Segmented } from '../components/ui'
import { getExercise } from '../data/exercises'
import type { CompletedSession } from '../db/models'
import { SESSION_TYPE_LABEL } from '../engine/generator'
import {
  countDoneSets,
  FEELING_EMOJI,
  feelingSeries,
  loadSeries,
  monthlySeries,
  muscleDistribution,
  regularityStreak,
  totalSeconds,
  trackedExercises,
  weeklySeries,
} from '../engine/stats'
import { usePlanned, useProfile, useSessions } from '../hooks/data'
import { addDays, dayKey, formatDayShort, formatDuration, formatMonth, formatTime, startOfMonth, startOfWeek, WEEKDAYS_SHORT } from '../lib/dates'

type Tab = 'historique' | 'graphiques' | 'calendrier'

export default function Progress() {
  const sessions = useSessions()
  const profile = useProfile()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('onglet') as Tab) ?? 'historique'
  const nav = useNavigate()
  if (!sessions || !profile) return null

  return (
    <main className="pb-nav px-5">
      <PageHeader title="Progression" subtitle="Votre parcours, à votre rythme" right={<IconButton label="Accomplissements" className="bg-surface shadow-soft" onClick={() => nav('/succes')}><Trophy size={20} /></IconButton>} />
      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <MiniStat icon={<Flame size={16} />} label="Séances" value={String(sessions.length)} />
        <MiniStat icon={<Clock size={16} />} label="Temps total" value={formatDuration(totalSeconds(sessions))} />
        <MiniStat icon={<CalendarCheck size={16} />} label="Semaines d’affilée" value={String(regularityStreak(sessions))} />
      </div>
      <Segmented
        value={tab}
        onChange={(t) => setParams({ onglet: t }, { replace: true })}
        options={[
          { value: 'historique', label: 'Historique' },
          { value: 'graphiques', label: 'Graphiques' },
          { value: 'calendrier', label: 'Calendrier' },
        ]}
      />
      <div className="mt-4">
        {tab === 'historique' && <History sessions={sessions} />}
        {tab === 'graphiques' && <Charts sessions={sessions} goal={profile.sessionsPerWeek} />}
        {tab === 'calendrier' && <CalendarView sessions={sessions} />}
      </div>
    </main>
  )
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <Card className="p-3">
      <span className="text-sage-strong">{icon}</span>
      <p className="mt-1 font-display text-xl font-semibold leading-tight">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </Card>
  )
}

function SessionCard({ s }: { s: CompletedSession }) {
  const nav = useNavigate()
  return (
    <Card as="button" className="flex items-center gap-3 p-3.5" onClick={() => nav(`/progression/seance/${s.id}`)}>
      <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-sage-soft leading-none">
        <span className="text-lg font-bold text-sage-strong">{new Date(s.date).getDate()}</span>
        <span className="text-[10px] uppercase text-muted">{new Date(s.date).toLocaleDateString('fr-FR', { month: 'short' })}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{s.title}</span>
        <span className="block text-sm text-muted">
          {formatTime(s.date)} · {formatDuration(s.durationSec)} · {countDoneSets(s)} séries
        </span>
      </span>
      {s.feeling && <span className="text-xl">{FEELING_EMOJI[s.feeling]}</span>}
      <ChevronRight size={18} className="text-muted" />
    </Card>
  )
}

function History({ sessions }: { sessions: CompletedSession[] }) {
  const groups = useMemo(() => {
    const m = new Map<string, CompletedSession[]>()
    for (const s of sessions) {
      const k = formatMonth(s.date)
      m.set(k, [...(m.get(k) ?? []), s])
    }
    return [...m.entries()]
  }, [sessions])
  if (!sessions.length) return <EmptyState title="Aucune séance pour l’instant" text="Chaque séance terminée sera enregistrée ici, avec tous ses détails." />
  return (
    <div>
      {groups.map(([month, list]) => (
        <section key={month}>
          <h2 className="mb-2 mt-4 text-sm font-semibold uppercase tracking-wider text-muted">
            {month} · {list.length} séance{list.length > 1 ? 's' : ''}
          </h2>
          <div className="space-y-2.5">
            {list.map((s) => (
              <SessionCard key={s.id} s={s} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function Charts({ sessions, goal }: { sessions: CompletedSession[]; goal: number }) {
  const [period, setPeriod] = useState<'semaine' | 'mois'>('semaine')
  const tracked = useMemo(() => trackedExercises(sessions).filter((id) => getExercise(id)?.category === 'force' || getExercise(id)?.category === 'gainage'), [sessions])
  const [exId, setExId] = useState<string>('')
  const chosen = exId || tracked[0] || ''
  const weekly = useMemo(() => weeklySeries(sessions, 12), [sessions])
  const monthly = useMemo(() => monthlySeries(sessions, 6), [sessions])
  const load = useMemo(() => (chosen ? loadSeries(chosen, sessions) : []), [chosen, sessions])
  const dist = useMemo(() => muscleDistribution(sessions), [sessions])
  const feel = useMemo(() => feelingSeries(sessions), [sessions])
  const has = sessions.length > 0
  const chosenEx = getExercise(chosen)
  const loadKey = chosenEx?.timeBased ? 'duree' : load.some((l) => l.charge) ? 'charge' : 'reps'

  return (
    <div className="space-y-4">
      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'semaine', label: 'Par semaine' },
          { value: 'mois', label: 'Par mois' },
        ]}
      />
      <ChartCard title="Nombre de séances" subtitle={period === 'semaine' ? `12 dernières semaines · objectif ${goal}/semaine` : '6 derniers mois'} empty={!has}>
        {period === 'semaine' ? <SimpleBar data={weekly} x="label" y="seances" name="Séances" /> : <SimpleBar data={monthly} x="label" y="seances" name="Séances" />}
      </ChartCard>
      <ChartCard title="Temps consacré au sport" subtitle="En minutes" empty={!has}>
        {period === 'semaine' ? <SimpleBar data={weekly} x="label" y="minutes" name="Temps" unit=" min" color="var(--lavender)" /> : <SimpleBar data={monthly} x="label" y="minutes" name="Temps" unit=" min" color="var(--lavender)" />}
      </ChartCard>

      <Card className="p-4">
        <p className="font-display text-lg font-semibold">Évolution par exercice</p>
        {tracked.length ? (
          <>
            <select className={inputClass + ' mt-2'} value={chosen} onChange={(e) => setExId(e.target.value)} aria-label="Choisir un exercice">
              {tracked.map((id) => (
                <option key={id} value={id}>
                  {getExercise(id)?.nameFr}
                </option>
              ))}
            </select>
            <p className="mt-2 text-sm text-muted">{loadKey === 'charge' ? 'Charge maximale (kg)' : loadKey === 'duree' ? 'Durée maximale (s)' : 'Répétitions totales'}</p>
            <div className="mt-2 h-52">
              {load.length >= 1 ? <SimpleLine data={load} x="label" y={loadKey} name={loadKey === 'charge' ? 'Charge' : loadKey === 'duree' ? 'Durée' : 'Répétitions'} unit={loadKey === 'charge' ? ' kg' : loadKey === 'duree' ? ' s' : ''} /> : null}
            </div>
          </>
        ) : (
          <div className="mt-3 flex h-40 items-center justify-center rounded-2xl bg-surface-2 px-6 text-center text-sm text-muted">Vos charges apparaîtront ici dès que vous aurez enregistré des séries.</div>
        )}
      </Card>

      <ChartCard title="Endurance" subtitle="Minutes de cardio par semaine" empty={!weekly.some((w) => w.cardio > 0)} emptyText="Vos minutes de cardio (tapis, vélo, elliptique, rameur…) apparaîtront ici.">
        <SimpleLine data={weekly} x="label" y="cardio" name="Cardio" unit=" min" color="var(--lavender)" />
      </ChartCard>

      <Card className="p-4">
        <p className="font-display text-lg font-semibold">Répartition des zones travaillées</p>
        <p className="text-sm text-muted">Nombre de séries (muscles principaux), depuis le début</p>
        <div className="mt-3" style={{ height: Math.max(160, dist.length * 26) }}>
          {dist.length ? <SimpleBar data={dist} x="label" y="series" name="Séries" layout="vertical" /> : <div className="flex h-full items-center justify-center rounded-2xl bg-surface-2 text-sm text-muted">Aucune donnée pour l’instant.</div>}
        </div>
      </Card>

      <Card className="p-4">
        <p className="font-display text-lg font-semibold">Régularité</p>
        <p className="text-sm text-muted">Chaque case est une semaine. Aucune pression : les semaines plus calmes font aussi partie du chemin.</p>
        <div className="mt-3 grid grid-cols-12 gap-1.5">
          {weekly.map((w) => (
            <div key={w.key} title={`${w.label} : ${w.seances} séance(s)`} className="flex flex-col items-center gap-1">
              <div className={cx('aspect-square w-full rounded-md', w.seances === 0 ? 'bg-surface-2' : w.seances >= goal ? 'bg-sage-strong' : 'bg-sage/50')} />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-muted">
          <span>il y a 12 sem.</span>
          <span>cette semaine</span>
        </div>
        <p className="mt-2 text-sm">
          <strong>{weekly.filter((w) => w.seances > 0).length}</strong> semaines actives sur 12 · série actuelle : <strong>{regularityStreak(sessions)}</strong> semaine(s)
        </p>
      </Card>

      <ChartCard title="Évolution du ressenti" subtitle="1 = inconfort · 5 = très bien" empty={feel.length < 1} emptyText="Indiquez votre ressenti en fin de séance pour suivre son évolution.">
        <SimpleLine data={feel} x="label" y="ressenti" name="Ressenti" color="var(--lavender)" domain={[1, 5]} />
      </ChartCard>
    </div>
  )
}

function CalendarView({ sessions }: { sessions: CompletedSession[] }) {
  const planned = usePlanned()
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [selected, setSelected] = useState<string>(dayKey())
  const nav = useNavigate()
  const first = startOfWeek(month)
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i))
  const byDay = useMemo(() => {
    const m = new Map<string, CompletedSession[]>()
    for (const s of sessions) m.set(dayKey(s.date), [...(m.get(dayKey(s.date)) ?? []), s])
    return m
  }, [sessions])
  const monthCount = sessions.filter((s) => new Date(s.date).getMonth() === month.getMonth() && new Date(s.date).getFullYear() === month.getFullYear()).length
  const sel = byDay.get(selected) ?? []
  const selPlanned = planned?.filter((p) => p.date === selected) ?? []

  return (
    <div>
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <IconButton label="Mois précédent" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
            <ChevronLeft />
          </IconButton>
          <div className="text-center">
            <p className="font-display text-lg font-semibold">{formatMonth(month)}</p>
            <p className="text-xs text-muted">{monthCount} jour{monthCount > 1 ? 's' : ''} d’entraînement</p>
          </div>
          <IconButton label="Mois suivant" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
            <ChevronRight />
          </IconButton>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted">
          {WEEKDAYS_SHORT.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {days.map((d) => {
            const k = dayKey(d)
            const inMonth = d.getMonth() === month.getMonth()
            const done = byDay.has(k)
            const plan = planned?.find((p) => p.date === k)
            return (
              <button
                key={k}
                type="button"
                onClick={() => setSelected(k)}
                className={cx(
                  'relative flex aspect-square items-center justify-center rounded-xl text-sm font-medium transition',
                  !inMonth && 'opacity-30',
                  done ? 'bg-sage-strong text-on-accent dark:bg-sage' : plan?.kind === 'seance' ? 'border-2 border-dashed border-lavender' : '',
                  selected === k && 'ring-2 ring-lavender ring-offset-2 ring-offset-surface',
                  k === dayKey() && !done && 'font-bold text-sage-strong',
                )}
              >
                {d.getDate()}
                {plan?.kind === 'repos' && !done && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-sand" />}
              </button>
            )
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-sage-strong" /> Séance réalisée</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded border-2 border-dashed border-lavender" /> Séance prévue</span>
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-sand" /> Récupération</span>
        </div>
      </Card>
      <SectionTitle>{formatDayShort(selected + 'T12:00:00')}</SectionTitle>
      <div className="space-y-2.5">
        {sel.map((s) => (
          <SessionCard key={s.id} s={s} />
        ))}
        {selPlanned.map((p) => (
          <Card key={p.id} as="button" className="p-3.5" onClick={() => nav('/planning')}>
            <p className="font-semibold">{p.kind === 'repos' ? 'Jour de récupération 🌙' : `Prévu : ${SESSION_TYPE_LABEL[p.type]} · ${p.durationMin} min`}</p>
            {p.label && <p className="text-sm text-muted">{p.label}</p>}
          </Card>
        ))}
        {!sel.length && !selPlanned.length && <p className="text-sm text-muted">Rien ce jour-là.</p>}
      </div>
    </div>
  )
}
