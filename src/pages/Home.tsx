import { CalendarDays, ChevronRight, Clock, Heart, Play, RotateCcw, Sparkles, Timer } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { BodySvg } from '../components/BodyMap'
import { HeroArt } from '../components/Hero'
import { Badge, Button, Card, EmptyState, IconButton, ProgressRing, SectionTitle, cx } from '../components/ui'
import { MUSCLES, MUSCLE_IDS } from '../data/muscles'
import { planFromSession, saveDraft, clonePlan } from '../db/actions'
import type { SessionPlan } from '../db/models'
import { SESSION_TYPE_LABEL } from '../engine/generator'
import { thisWeek, weekMuscleMap, totalSeconds, FEELING_EMOJI } from '../engine/stats'
import { useActiveSession, usePlanned, useProfile, useSessions, useTemplates } from '../hooks/data'
import { addDays, dayKey, formatDuration, formatLongDate, formatShortDate, greeting, startOfWeek, WEEKDAYS_SHORT } from '../lib/dates'
import { dailyMessage, weekMessage } from '../lib/messages'
import { planFromPlanned, quickGenerate, suggestType } from '../lib/session'

export default function Home() {
  const profile = useProfile()
  const sessions = useSessions()
  const active = useActiveSession()
  const templates = useTemplates()
  const planned = usePlanned()
  const nav = useNavigate()

  const week = useMemo(() => thisWeek(sessions ?? []), [sessions])
  const heat = useMemo(() => {
    const m = weekMuscleMap(sessions ?? [])
    const max = Math.max(1, ...Object.values(m))
    return Object.fromEntries(MUSCLE_IDS.map((k) => [k, m[k] / max]))
  }, [sessions])
  const suggestion = useMemo(() => (profile && sessions ? suggestType(profile, sessions) : null), [profile, sessions])

  if (!profile || !sessions) return null
  const goal = profile.sessionsPerWeek
  const today = dayKey()
  const todayPlanned = planned?.find((p) => p.date === today)
  const favorites = (templates ?? []).filter((t) => t.favorite)
  const last = sessions[0]
  const weekStart = startOfWeek()
  const recentMuscles = MUSCLE_IDS.filter((m) => (heat[m] ?? 0) > 0).sort((a, b) => heat[b] - heat[a])

  const open = async (plan: SessionPlan, meta?: { plannedId?: string; templateId?: string }) => {
    await saveDraft(plan, meta)
    nav('/entrainement/apercu')
  }

  return (
    <main className="pb-nav px-5">
      <header className="pt-safe flex items-start justify-between pb-2 pt-4">
        <div>
          <p className="text-sm font-medium text-muted">{formatLongDate(new Date())}</p>
          <h1 className="mt-0.5 font-display text-[30px] font-semibold leading-tight tracking-tight">
            {greeting()}
            {profile.firstName ? `, ${profile.firstName}` : ''} 🌿
          </h1>
        </div>
        <IconButton label="Chronomètre et minuteur" className="mt-3 bg-surface shadow-soft" onClick={() => nav('/outils')}>
          <Timer size={20} />
        </IconButton>
      </header>

      <Card className="animate-fade-up relative mt-3 overflow-hidden border-0 bg-gradient-to-br from-sage-soft via-surface to-lavender-soft p-5">
        <HeroArt className="pointer-events-none absolute -right-10 -top-6 w-56 opacity-50" />
        <p className="relative max-w-[70%] font-display text-lg leading-snug">« {dailyMessage()} »</p>
        <div className="relative mt-5 space-y-2.5">
          <Button block size="xl" icon={<Sparkles size={20} />} onClick={() => nav('/entrainement/creer')}>
            Créer ma séance du jour
          </Button>
          {active ? (
            <Button block size="lg" variant="secondary" icon={<Play size={18} />} onClick={() => nav('/seance')}>
              Reprendre ma séance en cours
            </Button>
          ) : (
            <Button block size="lg" variant="secondary" icon={<RotateCcw size={18} />} disabled={!last} onClick={() => last && open(planFromSession(last))}>
              {last ? 'Reprendre ma dernière séance' : 'Aucune séance précédente'}
            </Button>
          )}
        </div>
      </Card>

      {todayPlanned && (
        <Card className="mt-4 flex items-center gap-3" onClick={() => (todayPlanned.kind === 'seance' && !todayPlanned.completedSessionId ? open(planFromPlanned(profile, sessions, todayPlanned), { plannedId: todayPlanned.id }) : nav('/planning'))} as="button">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-lavender-soft">
            <CalendarDays size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted">Prévu aujourd’hui</span>
            <span className="block font-semibold">
              {todayPlanned.kind === 'repos'
                ? 'Jour de récupération 🌙'
                : todayPlanned.completedSessionId
                  ? `${SESSION_TYPE_LABEL[todayPlanned.type]} · réalisée ✓`
                  : `${SESSION_TYPE_LABEL[todayPlanned.type]} · ${todayPlanned.durationMin} min`}
            </span>
          </span>
          <ChevronRight className="text-muted" size={18} />
        </Card>
      )}

      <SectionTitle action={<button className="text-sm font-semibold text-sage-strong" onClick={() => nav('/planning')}>Planning</button>}>Ma semaine</SectionTitle>
      <Card className="p-5">
        <div className="flex items-center gap-5">
          <ProgressRing value={week.length / goal} size={92} stroke={9}>
            <div className="text-center">
              <span className="block font-display text-2xl font-semibold leading-none">
                {week.length}
                <span className="text-base text-muted">/{goal}</span>
              </span>
              <span className="text-[11px] text-muted">séances</span>
            </div>
          </ProgressRing>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-[15px] font-medium leading-snug">{weekMessage(week.length, goal)}</p>
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <Clock size={15} /> {formatDuration(totalSeconds(week))} d’activité
            </p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-7 gap-1.5">
          {WEEKDAYS_SHORT.map((d, i) => {
            const k = dayKey(addDays(weekStart, i))
            const done = week.some((s) => dayKey(s.date) === k)
            const plan = planned?.find((p) => p.date === k && p.kind === 'seance')
            return (
              <div key={i} className="flex flex-col items-center gap-1">
                <span className={cx('text-xs font-medium', k === today ? 'text-ink' : 'text-muted')}>{d}</span>
                <span
                  className={cx(
                    'flex h-8 w-8 items-center justify-center rounded-full text-xs',
                    done ? 'bg-sage-strong text-on-accent dark:bg-sage' : plan ? 'border-2 border-dashed border-lavender' : 'bg-surface-2',
                    k === today && !done && 'ring-2 ring-sage/50',
                  )}
                >
                  {done ? '✓' : ''}
                </span>
              </div>
            )
          })}
        </div>
      </Card>

      {suggestion && (
        <>
          <SectionTitle>Suggestion du jour</SectionTitle>
          <Card className="flex items-center gap-4 bg-lavender-soft/60" as="button" onClick={() => open(quickGenerate(profile, sessions, { type: suggestion.type }))}>
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-surface text-2xl">✨</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">
                {SESSION_TYPE_LABEL[suggestion.type]} · {profile.avgDuration} min
              </span>
              <span className="block text-sm text-muted">{suggestion.reason}</span>
            </span>
            <ChevronRight className="shrink-0 text-muted" size={18} />
          </Card>
        </>
      )}

      <SectionTitle>Zones travaillées cette semaine</SectionTitle>
      <Card className="flex items-center gap-2 p-4">
        <div className="flex w-[46%] shrink-0 gap-1">
          <BodySvg side="face" heat={heat} compact />
          <BodySvg side="dos" heat={heat} compact />
        </div>
        <div className="min-w-0 flex-1">
          {recentMuscles.length ? (
            <div className="flex flex-wrap gap-1.5">
              {recentMuscles.map((m) => (
                <Badge key={m}>{MUSCLES[m].label}</Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Vos zones travaillées apparaîtront ici après votre première séance de la semaine.</p>
          )}
        </div>
      </Card>

      {favorites.length > 0 && (
        <>
          <SectionTitle action={<button className="text-sm font-semibold text-sage-strong" onClick={() => nav('/entrainement')}>Tout voir</button>}>Mes favoris</SectionTitle>
          <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
            {favorites.map((t) => (
              <Card key={t.id} as="button" className="w-52 shrink-0" onClick={() => open(clonePlan(t.plan), { templateId: t.id })}>
                <Heart size={18} className="mb-6 fill-rose text-rose" />
                <p className="line-clamp-2 font-semibold">{t.name}</p>
                <p className="text-sm text-muted">
                  {t.plan.items.length} exercices · {t.plan.durationMin} min
                </p>
              </Card>
            ))}
          </div>
        </>
      )}

      <SectionTitle action={sessions.length > 0 && <button className="text-sm font-semibold text-sage-strong" onClick={() => nav('/progression')}>Historique</button>}>
        Dernières activités
      </SectionTitle>
      {sessions.length ? (
        <div className="space-y-2.5">
          {sessions.slice(0, 3).map((s) => (
            <Card key={s.id} as="button" className="flex items-center gap-3" onClick={() => nav(`/progression/seance/${s.id}`)}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sage-soft text-xl">{s.feeling ? FEELING_EMOJI[s.feeling] : '🏋️‍♀️'}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{s.title}</span>
                <span className="block text-sm text-muted">
                  {formatShortDate(s.date)} · {formatDuration(s.durationSec)}
                </span>
              </span>
              <ChevronRight className="text-muted" size={18} />
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState title="Votre histoire commence ici" text="Vos séances apparaîtront ici. Lancez-vous quand vous le sentez, à votre rythme." />
      )}
    </main>
  )
}
