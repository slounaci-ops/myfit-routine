import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleSlash,
  Info,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipForward,
  Square,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MachineVisual } from '../components/EquipmentArt'
import { ExerciseRow } from '../components/ExerciseRow'
import { MovementIllustration } from '../components/MovementArt'
import { Button, cx, IconButton, ProgressBar, ProgressRing, Segmented, Sheet, useUI } from '../components/ui'
import { EQUIPMENT_IDS, EQUIPMENT } from '../data/equipment'
import { getExercise } from '../data/exercises'
import { MUSCLES } from '../data/muscles'
import { abandonSession, achievementTitle, elapsedMs, finishSession, newLogFor, updateActive } from '../db/actions'
import type { ActiveSession, Difficulty4, ExerciseLog, SetLog } from '../db/models'
import { alternativesFor, replaceItem } from '../engine/generator'
import { lastPerformance, suggestNext } from '../engine/progression'
import { useActiveSession, useNow, useProfile, useSessions } from '../hooks/data'
import { formatClock, formatShortDate } from '../lib/dates'
import { chime, keepScreenOn, unlockAudio, vibrate } from '../lib/feedback'
import { formatKg, parseDecimal, repsLabel, secondsLabel } from '../lib/format'
import { REST_MESSAGES } from '../lib/messages'
import { PHASE_LABEL } from './Preview'

const FEEDBACK: { v: Difficulty4; label: string; emoji: string }[] = [
  { v: 'trop_facile', label: 'Trop facile', emoji: '🙂' },
  { v: 'adapte', label: 'Adapté', emoji: '👌' },
  { v: 'difficile', label: 'Difficile', emoji: '😤' },
  { v: 'trop_difficile', label: 'Trop difficile', emoji: '🥵' },
]

export default function Live() {
  const active = useActiveSession()
  const profile = useProfile()
  const sessions = useSessions()
  const nav = useNavigate()
  const { confirm, toast } = useUI()
  const [menu, setMenu] = useState(false)
  const [altMode, setAltMode] = useState<null | 'busy' | 'replace'>(null)
  const [showInfo, setShowInfo] = useState<boolean | null>(null)
  const [visualPref, setVisual] = useState<{ idx: number; v: 'machine' | 'mouvement' } | null>(null)
  const [finishing, setFinishing] = useState(false)
  const now = useNow(500, !!active)
  const chimed = useRef<number | undefined>(undefined)

  // Garder l'écran allumé
  useEffect(() => {
    if (!profile?.keepAwake) return
    void keepScreenOn(true)
    const onVis = () => document.visibilityState === 'visible' && keepScreenOn(true)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      void keepScreenOn(false)
    }
  }, [profile?.keepAwake])

  // Fin de récupération : son + vibration (une seule fois)
  useEffect(() => {
    if (!active?.restEndsAt || active.pausedAt) return
    if (now >= active.restEndsAt && chimed.current !== active.restEndsAt) {
      chimed.current = active.restEndsAt
      if (profile?.sound) chime()
      if (profile?.vibration) vibrate()
      const endedAt = active.restEndsAt
      setTimeout(() => updateActive((a) => (a.restEndsAt === endedAt ? { ...a, restEndsAt: undefined, restTotalSec: undefined } : a)), 1400)
    }
  }, [now, active?.restEndsAt, active?.pausedAt, profile?.sound, profile?.vibration])

  if (active === undefined || !profile || !sessions || (finishing && !active)) return null
  if (!active) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="font-display text-2xl">Aucune séance en cours</p>
        <Button onClick={() => nav('/entrainement/creer')}>Créer ma séance</Button>
      </div>
    )
  }

  const a = active
  const idx = Math.min(a.currentIndex, a.plan.items.length - 1)
  const item = a.plan.items[idx]
  const log = a.logs[idx]
  const ex = getExercise(item.exerciseId)!
  const equipment = a.plan.equipment ?? profile.availableEquipment ?? EQUIPMENT_IDS
  const totalSets = a.logs.reduce((s, l) => s + (l.skipped ? 0 : l.sets.length), 0)
  const doneSets = a.logs.reduce((s, l) => s + l.sets.filter((x) => x.done).length, 0)
  const elapsed = elapsedMs(a, now) / 1000
  const remainingMin = a.plan.items.reduce((s, it, i) => {
    if (i < idx || a.logs[i]?.skipped) return s
    const l = a.logs[i]
    const frac = l ? 1 - l.sets.filter((x) => x.done).length / Math.max(1, l.sets.length) : 1
    return s + it.estMin * frac
  }, 0)
  const paused = !!a.pausedAt
  const resting = !!a.restEndsAt
  const restLeft = a.restEndsAt ? Math.max(0, (paused ? (a.restRemainingMs ?? 0) : a.restEndsAt - now) / 1000) : 0
  const allDone = log.sets.every((x) => x.done)
  const isLast = idx === a.plan.items.length - 1
  const last = lastPerformance(ex.id, sessions)
  const suggestion = suggestNext(ex.id, sessions)
  const infoOpen = showInfo ?? profile.beginnerMode
  const timed = !!item.timeSec
  const isCardio = ex.category === 'cardio'
  const visual = visualPref?.idx === idx ? visualPref.v : EQUIPMENT[ex.equipment].kind === 'sans_materiel' ? 'mouvement' : 'machine'

  const setLog = (mut: (l: ExerciseLog) => void) =>
    updateActive((s) => {
      mut(s.logs[idx])
    })

  const validateSet = (i: number, values: Partial<SetLog>) => {
    unlockAudio()
    updateActive((s) => {
      const l = s.logs[idx]
      l.sets[i] = { ...l.sets[i], ...values, done: true }
      // préremplit la série suivante avec la même charge
      if (l.sets[i + 1] && !l.sets[i + 1].done && values.weight !== undefined && l.sets[i + 1].weight === undefined) l.sets[i + 1].weight = values.weight
      const remaining = l.sets.some((x) => !x.done)
      const rest = item.restSec
      if (remaining && rest > 0 && !s.pausedAt) {
        s.restEndsAt = Date.now() + rest * 1000
        s.restTotalSec = rest
      }
    })
    if (profile.vibration) vibrate(30)
  }

  const undoSet = (i: number) => setLog((l) => (l.sets[i].done = false))

  const goTo = (i: number) =>
    updateActive((s) => {
      s.currentIndex = Math.max(0, Math.min(s.plan.items.length - 1, i))
      s.restEndsAt = undefined
      s.restTotalSec = undefined
    })

  const next = () => (isLast ? finish() : goTo(idx + 1))

  const skip = async () => {
    await updateActive((s) => {
      s.logs[idx].skipped = !s.logs[idx].sets.some((x) => x.done)
    })
    toast('Exercice passé — aucun souci !')
    if (!isLast) goTo(idx + 1)
  }

  const togglePause = () =>
    updateActive((s) => {
      if (s.pausedAt) {
        s.pausedMs += Date.now() - s.pausedAt
        if (s.restRemainingMs !== undefined && s.restEndsAt) s.restEndsAt = Date.now() + s.restRemainingMs
        s.pausedAt = undefined
        s.restRemainingMs = undefined
      } else {
        s.pausedAt = Date.now()
        if (s.restEndsAt) s.restRemainingMs = Math.max(0, s.restEndsAt - Date.now())
      }
    })

  const adjustRest = (delta: number) =>
    updateActive((s) => {
      if (!s.restEndsAt) return
      s.restEndsAt = Math.max(Date.now() + 1000, s.restEndsAt + delta * 1000)
      s.restTotalSec = Math.max(5, (s.restTotalSec ?? 0) + delta)
    })

  const replaceWith = async (newId: string) => {
    await updateActive((s) => {
      const it = replaceItem(s.plan.items[idx], newId, s.plan, profile.level)
      s.plan.items[idx] = it
      s.logs[idx] = newLogFor(it, sessions)
    })
    setAltMode(null)
    toast(`Nouvel exercice : ${getExercise(newId)?.nameFr}`)
  }

  const finish = async () => {
    const pending = a.logs.filter((l) => !l.skipped && l.sets.some((x) => !x.done)).length
    if (pending && !(await confirm({ title: 'Terminer la séance ?', text: 'Certaines séries ne sont pas validées : elles ne seront pas comptées. Ce n’est pas grave du tout !', confirmLabel: 'Terminer' }))) return
    setFinishing(true)
    const res = await finishSession()
    if (res) {
      for (const u of res.unlocked) {
        const t = achievementTitle(u)
        if (t) toast(`${t.emoji} Nouveau : ${t.title}`)
      }
      nav(`/seance/bilan/${res.id}`, { replace: true })
    }
  }

  const abandon = async () => {
    if (await confirm({ title: 'Abandonner la séance ?', text: 'Rien ne sera enregistré dans votre historique.', confirmLabel: 'Abandonner', danger: true })) {
      setFinishing(true)
      await abandonSession()
      nav('/', { replace: true })
    }
  }

  const alts = altMode ? alternativesFor(ex.id, { equipment, avoided: profile.avoidedExercises, excludeIds: a.plan.items.map((x) => x.exerciseId), busyMachine: altMode === 'busy', level: profile.level }) : []

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Barre du haut */}
      <header className="pt-safe sticky top-0 z-20 bg-bg/90 px-4 pb-2 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <IconButton label="Menu de la séance" onClick={() => setMenu(true)} className="bg-surface shadow-soft">
            <X size={20} />
          </IconButton>
          <div className="flex-1 text-center">
            <p className={cx('font-display text-2xl font-semibold tabular-nums', paused && 'text-muted')}>{formatClock(elapsed)}</p>
            <p className="text-xs text-muted">{paused ? 'En pause' : `≈ ${Math.max(1, Math.round(remainingMin))} min restantes`}</p>
          </div>
          <IconButton label={paused ? 'Reprendre' : 'Pause'} onClick={togglePause} className={cx('shadow-soft', paused ? 'bg-sage-strong text-on-accent' : 'bg-surface')}>
            {paused ? <Play size={20} /> : <Pause size={20} />}
          </IconButton>
        </div>
        <ProgressBar value={totalSets ? doneSets / totalSets : 0} className="mt-2" />
        <div className="no-scrollbar mt-2 flex gap-1 overflow-x-auto">
          {a.plan.items.map((it, i) => {
            const l = a.logs[i]
            const done = l && l.sets.every((x) => x.done)
            return (
              <button
                key={it.uid}
                type="button"
                aria-label={`Aller à l’exercice ${i + 1}`}
                onClick={() => goTo(i)}
                className={cx('h-1.5 min-w-4 flex-1 rounded-full transition', i === idx ? 'bg-lavender' : done ? 'bg-sage' : l?.skipped ? 'bg-rose/50' : 'bg-line')}
              />
            )
          })}
        </div>
      </header>

      <main className="flex-1 px-4 pb-[calc(env(safe-area-inset-bottom)+9rem)]">
        <p className="mt-2 text-sm font-semibold text-muted">
          {PHASE_LABEL[item.phase]} · {idx + 1}/{a.plan.items.length}
        </p>
        <h1 className="font-display text-[27px] font-semibold leading-tight tracking-tight">{ex.nameFr}</h1>
        <p className="text-sm text-muted">
          {EQUIPMENT[ex.equipment].label} · {ex.primary.map((m) => MUSCLES[m].label).join(', ')}
        </p>

        <div className="relative mt-3">
          {visual === 'machine' ? (
            <MachineVisual id={ex.equipment} className="aspect-[16/9] w-full" showCaption />
          ) : (
            <div className="aspect-[16/9] w-full rounded-3xl bg-gradient-to-br from-sage-soft to-lavender-soft p-3">
              <MovementIllustration pattern={ex.pattern} />
            </div>
          )}
        </div>
        <Segmented
          className="mx-auto mt-2 w-56"
          value={visual}
          onChange={(v) => setVisual({ idx, v })}
          options={[
            { value: 'machine', label: 'Machine' },
            { value: 'mouvement', label: 'Mouvement' },
          ]}
        />

        {/* Consignes */}
        <button type="button" onClick={() => setShowInfo(!infoOpen)} className="mt-3 flex w-full items-center justify-between rounded-2xl bg-surface px-4 py-3 text-left font-semibold shadow-soft">
          <span className="flex items-center gap-2">
            <Info size={18} className="text-sage-strong" /> Consignes d’exécution
          </span>
          <ChevronDown size={18} className={cx('transition', infoOpen && 'rotate-180')} />
        </button>
        {infoOpen && (
          <div className="animate-fade-up mt-2 space-y-2 rounded-2xl bg-surface p-4 text-[15px] shadow-soft">
            <p>
              <strong>Réglage :</strong> {ex.setup}
            </p>
            <p>
              <strong>Départ :</strong> {ex.start}
            </p>
            <ol className="list-decimal space-y-1 pl-5">
              {ex.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <p>
              <strong>Respiration :</strong> {ex.breathing}
            </p>
            {profile.beginnerMode && (
              <>
                <p className="text-sm text-muted">
                  <strong>À éviter :</strong> {ex.mistakes.join(' · ')}
                </p>
                {ex.beginnerTip && <p className="rounded-xl bg-lavender-soft p-3 text-sm">💡 {ex.beginnerTip}</p>}
              </>
            )}
          </div>
        )}

        {/* Performance précédente */}
        <div className="mt-3 rounded-2xl bg-sand-soft p-3.5 text-sm">
          {last ? (
            <p className="mb-1 font-semibold">
              Dernière fois ({formatShortDate(last.date)}) :{' '}
              {timed
                ? last.maxDuration
                  ? secondsLabel(last.maxDuration)
                  : '—'
                : `${last.sets.length} × ${last.sets.map((x) => x.reps ?? '?').join('/')} rép.${last.maxWeight ? ` à ${formatKg(last.maxWeight)}` : ''}`}
            </p>
          ) : null}
          <p>{suggestion.text}</p>
        </div>

        {/* Séries */}
        <div className="mt-4 space-y-2.5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl font-semibold">Séries</h2>
            <span className="text-sm text-muted">
              Objectif : {timed ? (item.sets > 1 ? `${item.sets} × ${secondsLabel(item.timeSec!)}` : secondsLabel(item.timeSec!)) : `${item.sets} × ${repsLabel(item.repsMin, item.repsMax)}${ex.unilateral ? ' par côté' : ''}`}
              {item.restSec ? ` · repos ${secondsLabel(item.restSec)}` : ''}
            </span>
          </div>
          {log.sets.map((set, i) =>
            timed ? (
              <TimedSetRow key={`${log.uid}-${i}`} n={i + 1} set={set} target={item.timeSec!} cardio={isCardio} sound={profile.sound} vibration={profile.vibration} onValidate={(v) => validateSet(i, v)} onUndo={() => undoSet(i)} />
            ) : (
              <RepSetRow key={`${log.uid}-${i}`} n={i + 1} set={set} target={item} lastSet={last?.sets[i]} bodyweight={EQUIPMENT[ex.equipment].kind === 'sans_materiel'} onValidate={(v) => validateSet(i, v)} onUndo={() => undoSet(i)} onChange={(v) => setLog((l) => (l.sets[i] = { ...l.sets[i], ...v }))} />
            ),
          )}
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" icon={<Plus size={16} />} onClick={() => setLog((l) => l.sets.push({ ...l.sets[l.sets.length - 1], done: false, reps: undefined }))}>
              Ajouter une série
            </Button>
            {log.sets.length > 1 && !log.sets[log.sets.length - 1].done && (
              <Button size="sm" variant="ghost" icon={<Minus size={16} />} onClick={() => setLog((l) => l.sets.pop())}>
                Retirer
              </Button>
            )}
          </div>
        </div>

        {/* Ressenti de l'exercice */}
        {allDone && item.phase !== 'echauffement' && item.phase !== 'retour' && (
          <div className="animate-fade-up mt-4 rounded-3xl bg-surface p-4 shadow-soft">
            <p className="mb-3 font-semibold">Comment était cet exercice ? <span className="font-normal text-muted">(facultatif)</span></p>
            <div className="grid grid-cols-4 gap-2">
              {FEEDBACK.map((f) => (
                <button
                  key={f.v}
                  type="button"
                  aria-pressed={log.feedback === f.v}
                  onClick={() => setLog((l) => (l.feedback = l.feedback === f.v ? undefined : f.v))}
                  className={cx('flex flex-col items-center gap-1 rounded-2xl border px-1 py-2.5 text-xs font-semibold', log.feedback === f.v ? 'border-sage-strong bg-sage-soft' : 'border-line')}
                >
                  <span className="text-xl">{f.emoji}</span>
                  {f.label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setLog((l) => (l.painReported = !l.painReported))} className={cx('mt-3 w-full rounded-2xl border px-3 py-2.5 text-sm font-semibold', log.painReported ? 'border-rose bg-rose-soft' : 'border-line text-muted')}>
              🩹 J’ai ressenti un inconfort ou une douleur
            </button>
            {log.painReported && (
              <p className="mt-2 rounded-2xl bg-rose-soft p-3 text-sm">
                Arrêtez cet exercice pour aujourd’hui. Si la douleur persiste, demandez l’avis d’un professionnel de santé. Il sera proposé plus doucement la prochaine fois.
              </p>
            )}
          </div>
        )}
      </main>

      {/* Actions du bas */}
      <footer className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-lg border-t border-line/60 bg-bg/92 px-4 pt-2.5 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur-xl">
        <div className="mb-2 grid grid-cols-3 gap-2">
          <Button size="sm" variant="secondary" icon={<CircleSlash size={15} />} onClick={() => setAltMode('busy')}>
            Occupée
          </Button>
          <Button size="sm" variant="secondary" icon={<Repeat size={15} />} onClick={() => setAltMode('replace')}>
            Remplacer
          </Button>
          <Button size="sm" variant="secondary" icon={<SkipForward size={15} />} onClick={skip}>
            Passer
          </Button>
        </div>
        <div className="flex gap-2">
          <Button size="xl" variant="secondary" disabled={idx === 0} onClick={() => goTo(idx - 1)} aria-label="Exercice précédent" className="!px-4">
            <ChevronLeft size={22} />
          </Button>
          <Button size="xl" block onClick={next} variant={allDone || isLast ? 'primary' : 'soft'}>
            {isLast ? 'Terminer la séance' : 'Exercice suivant'}
            {!isLast && <ChevronRight size={20} />}
          </Button>
        </div>
      </footer>

      {/* Récupération */}
      {resting && <RestOverlay left={restLeft} total={a.restTotalSec ?? item.restSec} paused={paused} nextLabel={nextSetLabel(a, idx)} onAdjust={adjustRest} onSkip={() => updateActive((s) => ({ ...s, restEndsAt: undefined, restTotalSec: undefined }))} />}

      {/* Pause */}
      {paused && !resting && (
        <div className="animate-fade-in fixed inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-bg/95 px-8 text-center backdrop-blur">
          <p className="font-display text-3xl font-semibold">Séance en pause</p>
          <p className="text-muted">Prenez votre temps. Votre séance est sauvegardée.</p>
          <Button size="xl" icon={<Play size={20} />} onClick={togglePause}>
            Reprendre
          </Button>
        </div>
      )}

      <Sheet open={menu} onClose={() => setMenu(false)} title="Séance">
        <div className="space-y-2.5 pb-2">
          <Button block size="lg" onClick={() => (setMenu(false), finish())} icon={<Check size={18} />}>
            Terminer et enregistrer
          </Button>
          <Button block size="lg" variant="secondary" onClick={() => (setMenu(false), togglePause())} icon={paused ? <Play size={18} /> : <Pause size={18} />}>
            {paused ? 'Reprendre' : 'Mettre en pause'}
          </Button>
          <Button block size="lg" variant="secondary" onClick={() => nav('/')}>
            Revenir à l’accueil (la séance reste en cours)
          </Button>
          <Button block size="lg" variant="danger" onClick={() => (setMenu(false), abandon())} icon={<Square size={16} />}>
            Abandonner la séance
          </Button>
        </div>
      </Sheet>

      <Sheet open={!!altMode} onClose={() => setAltMode(null)} title={altMode === 'busy' ? 'Machine occupée ?' : 'Remplacer l’exercice'}>
        <p className="mb-3 text-sm text-muted">
          {altMode === 'busy' ? 'Voici des exercices équivalents sur un autre équipement :' : 'Exercices équivalents disponibles :'}
        </p>
        <div className="space-y-2.5">
          {alts.slice(0, 8).map((e) => (
            <ExerciseRow key={e.id} ex={e} onClick={() => replaceWith(e.id)} />
          ))}
          {!alts.length && <p className="py-4 text-center text-muted">Aucune alternative disponible avec votre matériel.</p>}
        </div>
        {altMode === 'busy' && (
          <Button
            block
            variant="soft"
            className="mt-4"
            onClick={async () => {
              // On déplace l'exercice à la fin pour y revenir plus tard
              await updateActive((s) => {
                const [it] = s.plan.items.splice(idx, 1)
                const [lg] = s.logs.splice(idx, 1)
                const retour = s.plan.items.findIndex((x) => x.phase === 'retour')
                const at = retour === -1 ? s.plan.items.length : retour
                s.plan.items.splice(at, 0, it)
                s.logs.splice(at, 0, lg)
              })
              setAltMode(null)
              toast('Exercice déplacé plus tard dans la séance')
            }}
          >
            Faire cet exercice plus tard
          </Button>
        )}
      </Sheet>
    </div>
  )
}

function nextSetLabel(a: ActiveSession, idx: number): string {
  const l = a.logs[idx]
  const n = l.sets.findIndex((x) => !x.done)
  return n >= 0 ? `Série ${n + 1} sur ${l.sets.length}` : 'Exercice suivant'
}

function RestOverlay({ left, total, paused, nextLabel, onAdjust, onSkip }: { left: number; total: number; paused: boolean; nextLabel: string; onAdjust: (d: number) => void; onSkip: () => void }) {
  const [msg] = useState(() => REST_MESSAGES[Math.floor(Math.random() * REST_MESSAGES.length)])
  const done = left <= 0
  return (
    <div className="animate-fade-in fixed inset-0 z-40 flex flex-col items-center justify-center bg-bg/95 px-6 backdrop-blur" role="timer" aria-live="polite">
      <p className="mb-6 text-sm font-semibold uppercase tracking-[0.2em] text-muted">{done ? 'C’est reparti !' : paused ? 'Pause' : 'Récupération'}</p>
      <ProgressRing value={total ? left / total : 0} size={250} stroke={14} color={done ? 'var(--lavender)' : 'var(--sage-strong)'}>
        <div className="text-center">
          <p className="font-display text-7xl font-semibold tabular-nums">{formatClock(Math.ceil(left))}</p>
          <p className="mt-1 text-muted">{msg}</p>
        </div>
      </ProgressRing>
      <p className="mt-6 font-semibold">À suivre : {nextLabel}</p>
      <div className="mt-6 flex w-full max-w-sm gap-3">
        <Button size="lg" variant="secondary" block onClick={() => onAdjust(-15)}>
          −15 s
        </Button>
        <Button size="lg" variant="secondary" block onClick={() => onAdjust(15)}>
          +15 s
        </Button>
      </div>
      <Button size="xl" block className="mt-3 max-w-sm" onClick={onSkip}>
        {done ? 'Continuer' : 'Passer la récupération'}
      </Button>
    </div>
  )
}

function RepSetRow({
  n,
  set,
  target,
  lastSet,
  bodyweight,
  onValidate,
  onUndo,
  onChange,
}: {
  n: number
  set: SetLog
  target: { repsMin: number; repsMax: number }
  lastSet?: SetLog
  bodyweight: boolean
  onValidate: (v: Partial<SetLog>) => void
  onUndo: () => void
  onChange: (v: Partial<SetLog>) => void
}) {
  const [w, setW] = useState(set.weight !== undefined ? String(set.weight).replace('.', ',') : '')
  const [r, setR] = useState(set.reps !== undefined ? String(set.reps) : '')
  // synchronise si la valeur change ailleurs (préremplissage)
  useEffect(() => {
    if (set.weight !== undefined && w === '') setW(String(set.weight).replace('.', ','))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set.weight])
  const commit = () => onChange({ weight: parseDecimal(w), reps: parseDecimal(r) })
  const validate = () => onValidate({ weight: parseDecimal(w), reps: parseDecimal(r) ?? target.repsMax })
  return (
    <div className={cx('flex items-center gap-2 rounded-3xl border p-2.5 transition', set.done ? 'border-sage/50 bg-sage-soft' : 'border-line bg-surface shadow-soft')}>
      <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-bold', set.done ? 'bg-sage-strong text-on-accent' : 'bg-surface-2')}>{n}</span>
      {!bodyweight && (
        <label className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold text-muted">Charge (kg)</span>
          <input
            inputMode="decimal"
            value={w}
            disabled={set.done}
            placeholder={lastSet?.weight !== undefined ? String(lastSet.weight) : '—'}
            onChange={(e) => setW(e.target.value)}
            onBlur={commit}
            aria-label={`Charge série ${n}`}
            className="w-full bg-transparent text-2xl font-semibold tabular-nums outline-none placeholder:text-muted/50"
          />
        </label>
      )}
      <label className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold text-muted">Répétitions</span>
        <input
          inputMode="numeric"
          value={r}
          disabled={set.done}
          placeholder={repsLabel(target.repsMin, target.repsMax)}
          onChange={(e) => setR(e.target.value)}
          onBlur={commit}
          aria-label={`Répétitions série ${n}`}
          className="w-full bg-transparent text-2xl font-semibold tabular-nums outline-none placeholder:text-muted/50"
        />
      </label>
      {set.done ? (
        <button type="button" onClick={onUndo} aria-label={`Annuler la validation de la série ${n}`} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sage-strong text-on-accent">
          <Check size={26} />
        </button>
      ) : (
        <button type="button" onClick={validate} aria-label={`Valider la série ${n}`} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-sage-strong text-sage-strong transition active:scale-90">
          <Check size={26} />
        </button>
      )}
    </div>
  )
}

function TimedSetRow({ n, set, target, cardio, sound, vibration, onValidate, onUndo }: { n: number; set: SetLog; target: number; cardio: boolean; sound: boolean; vibration: boolean; onValidate: (v: Partial<SetLog>) => void; onUndo: () => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [minutes, setMinutes] = useState(String(Math.round((set.durationSec ?? target) / 60)))
  const [level, setLevel] = useState(set.level !== undefined ? String(set.level) : '')
  const now = useNow(250, startedAt !== null)
  const elapsed = startedAt ? Math.floor((now - startedAt) / 1000) : 0
  const left = Math.max(0, target - elapsed)
  const fired = useRef(false)
  useEffect(() => {
    if (startedAt && left === 0 && !fired.current) {
      fired.current = true
      if (sound) chime()
      if (vibration) vibrate()
      onValidate({ durationSec: target, level: parseDecimal(level) })
      setStartedAt(null)
    }
  }, [left, startedAt, sound, vibration, onValidate, target, level])

  if (set.done) {
    return (
      <div className="flex items-center gap-3 rounded-3xl border border-sage/50 bg-sage-soft p-2.5">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-strong font-bold text-on-accent">{n}</span>
        <span className="flex-1 font-semibold">
          {secondsLabel(set.durationSec ?? target)}
          {set.level !== undefined ? ` · niveau ${set.level}` : ''}
        </span>
        <button type="button" onClick={onUndo} aria-label="Annuler" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-strong text-on-accent">
          <Check size={24} />
        </button>
      </div>
    )
  }
  return (
    <div className="rounded-3xl border border-line bg-surface p-3 shadow-soft">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-2 font-bold">{n}</span>
        <div className="flex-1">
          <p className="font-display text-3xl font-semibold tabular-nums">{formatClock(startedAt ? left : target)}</p>
        </div>
        {startedAt ? (
          <Button size="lg" variant="soft" onClick={() => (onValidate({ durationSec: elapsed, level: parseDecimal(level) }), setStartedAt(null))}>
            Arrêter
          </Button>
        ) : (
          <Button size="lg" icon={<Play size={18} />} onClick={() => (unlockAudio(), (fired.current = false), setStartedAt(Date.now()))}>
            Démarrer
          </Button>
        )}
      </div>
      {cardio && (
        <div className="mt-3 flex items-end gap-2">
          <label className="flex-1">
            <span className="text-[11px] font-semibold text-muted">Durée réalisée (min)</span>
            <input inputMode="decimal" value={minutes} onChange={(e) => setMinutes(e.target.value)} className="w-full rounded-xl bg-surface-2 px-3 py-2 text-lg font-semibold outline-none" />
          </label>
          <label className="flex-1">
            <span className="text-[11px] font-semibold text-muted">Niveau / vitesse</span>
            <input inputMode="decimal" value={level} placeholder="facultatif" onChange={(e) => setLevel(e.target.value)} className="w-full rounded-xl bg-surface-2 px-3 py-2 text-lg font-semibold outline-none placeholder:text-sm placeholder:font-normal" />
          </label>
          <Button size="lg" variant="secondary" aria-label="Valider sans chronomètre" onClick={() => onValidate({ durationSec: Math.round((parseDecimal(minutes) ?? target / 60) * 60), level: parseDecimal(level) })}>
            <Check size={20} />
          </Button>
        </div>
      )}
      {!cardio && (
        <button type="button" className="mt-2 text-sm font-semibold text-sage-strong" onClick={() => onValidate({ durationSec: target })}>
          Valider sans chronomètre
        </button>
      )}
    </div>
  )
}

