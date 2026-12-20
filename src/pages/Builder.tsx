import { Battery, BatteryFull, BatteryLow, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BodyMap } from '../components/BodyMap'
import { EquipmentSection, ZoneChips } from '../components/ProfileSections'
import { Button, Card, Chip, cx, PageHeader, Segmented, Sheet } from '../components/ui'
import { DAY_GOALS, defaultDayGoal, type DayGoal } from '../data/goals'
import { EQUIPMENT_IDS } from '../data/equipment'
import type { EquipmentId, MuscleId } from '../data/types'
import { db } from '../db/db'
import { saveDraft } from '../db/actions'
import type { Energy, Intensity, SessionType } from '../db/models'
import { DURATIONS, generateSession, SESSION_TYPES, TYPE_ZONES } from '../engine/generator'
import { useProfile, useSessions } from '../hooks/data'
import { genContext } from '../lib/session'

type EquipMode = 'mes' | 'tout' | 'perso'

interface BuilderState {
  duration: number
  type: SessionType
  zones: MuscleId[]
  dayGoal: DayGoal
  energy: Energy
  intensity: Intensity
  equipMode: EquipMode
  custom: EquipmentId[]
}

const ENERGY: { v: Energy; label: string; icon: typeof Battery }[] = [
  { v: 1, label: 'Basse', icon: BatteryLow },
  { v: 2, label: 'Moyenne', icon: Battery },
  { v: 3, label: 'Haute', icon: BatteryFull },
]

export default function Builder() {
  const profile = useProfile()
  const sessions = useSessions()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [s, setS] = useState<BuilderState | null>(null)
  const [equipSheet, setEquipSheet] = useState(false)

  useEffect(() => {
    if (!profile || s) return
    void (async () => {
      const last = (await db.kv.get('lastBuilder'))?.value as Partial<BuilderState> | undefined
      const qZones = params.get('zones')?.split(',').filter(Boolean) as MuscleId[] | undefined
      const qType = params.get('type') as SessionType | null
      const type: SessionType = qType ?? (qZones?.length ? 'personnalisee' : (last?.type ?? 'full_body'))
      setS({
        duration: Number(params.get('duree')) || last?.duration || profile.avgDuration,
        type,
        zones: qZones ?? (type === 'personnalisee' ? (last?.zones ?? profile.priorityZones) : []),
        dayGoal: type === 'cardio' ? 'endurance' : type === 'mobilite' ? 'mobilite' : (last?.dayGoal ?? defaultDayGoal(profile.goals)),
        energy: 2,
        intensity: last?.intensity ?? (profile.level === 'debutant' ? 'douce' : 'moderee'),
        equipMode: last?.equipMode ?? 'mes',
        custom: last?.custom ?? profile.availableEquipment,
      })
    })()
  }, [profile, params, s])

  const mapZones = useMemo(() => (s ? (s.type === 'personnalisee' ? s.zones : TYPE_ZONES[s.type]) : []), [s])

  if (!profile || !sessions || !s) return null
  const set = (patch: Partial<BuilderState>) => setS({ ...s, ...patch })

  const toggleZone = (m: MuscleId) => {
    const base = s.type === 'personnalisee' ? s.zones : TYPE_ZONES[s.type]
    const zones = base.includes(m) ? base.filter((x) => x !== m) : [...base, m]
    set({ type: 'personnalisee', zones })
  }

  const equipment: EquipmentId[] = s.equipMode === 'tout' ? [...EQUIPMENT_IDS] : s.equipMode === 'perso' ? s.custom : profile.availableEquipment

  const generate = async () => {
    const plan = generateSession(
      { durationMin: s.duration, type: s.type, zones: s.type === 'personnalisee' ? s.zones : [], dayGoal: s.dayGoal, energy: s.energy, intensity: s.intensity, equipment },
      genContext(profile, sessions),
    )
    await db.kv.put({ key: 'lastBuilder', value: s })
    await saveDraft(plan)
    nav('/entrainement/apercu')
  }

  const canGenerate = s.type !== 'personnalisee' || s.zones.length > 0

  return (
    <main className="px-5 pb-[calc(env(safe-area-inset-bottom)+11rem)]">
      <PageHeader title="Créer ma séance" subtitle="Quelques questions pour une séance sur mesure" back />

      <Question n={1} title="Combien de temps avez-vous ?">
        <div className="grid grid-cols-4 gap-2">
          {DURATIONS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={s.duration === d}
              onClick={() => set({ duration: d })}
              className={cx('h-14 rounded-2xl text-base font-semibold transition active:scale-95', s.duration === d ? 'bg-sage-strong text-on-accent dark:bg-sage' : 'bg-surface border border-line')}
            >
              {d}
              <span className="text-xs font-medium"> min</span>
            </button>
          ))}
        </div>
      </Question>

      <Question n={2} title="Que voulez-vous travailler ?">
        <div className="no-scrollbar -mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1">
          {SESSION_TYPES.map((t) => (
            <Chip key={t.id} selected={s.type === t.id} onClick={() => set({ type: t.id, zones: t.id === 'personnalisee' ? s.zones : [], dayGoal: t.id === 'cardio' ? 'endurance' : t.id === 'mobilite' ? 'mobilite' : t.id === 'douce' ? 'detente' : s.dayGoal })} className="shrink-0">
              {t.label}
            </Chip>
          ))}
        </div>
        <Card className="p-4">
          <p className="mb-3 text-center text-sm text-muted">Touchez les zones pour composer une séance personnalisée</p>
          <BodyMap selected={mapZones} onToggle={toggleZone} />
          <ZoneChips selected={mapZones} onToggle={toggleZone} />
        </Card>
      </Question>

      <Question n={3} title="Votre objectif aujourd’hui">
        <div className="space-y-2">
          {DAY_GOALS.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={s.dayGoal === g.id}
              onClick={() => set({ dayGoal: g.id })}
              className={cx('flex w-full flex-col rounded-2xl border px-4 py-3 text-left transition', s.dayGoal === g.id ? 'border-sage-strong bg-sage-soft' : 'border-line bg-surface')}
            >
              <span className="font-semibold">{g.label}</span>
              <span className="text-sm text-muted">{g.hint}</span>
            </button>
          ))}
        </div>
      </Question>

      <Question n={4} title="Votre niveau d’énergie">
        <div className="grid grid-cols-3 gap-2">
          {ENERGY.map(({ v, label, icon: Icon }) => (
            <button
              key={v}
              type="button"
              aria-pressed={s.energy === v}
              onClick={() => set({ energy: v, intensity: v === 1 ? 'douce' : s.intensity })}
              className={cx('flex h-20 flex-col items-center justify-center gap-1 rounded-2xl border font-semibold transition', s.energy === v ? 'border-sage-strong bg-sage-soft' : 'border-line bg-surface')}
            >
              <Icon size={22} className={v === 1 ? 'text-rose' : v === 2 ? 'text-sand' : 'text-sage-strong'} />
              {label}
            </button>
          ))}
        </div>
      </Question>

      <Question n={5} title="Intensité souhaitée">
        <Segmented
          value={s.intensity}
          onChange={(intensity) => set({ intensity })}
          options={[
            { value: 'douce', label: 'Douce' },
            { value: 'moderee', label: 'Modérée' },
            { value: 'soutenue', label: 'Soutenue' },
          ]}
        />
      </Question>

      <Question n={6} title="Matériel disponible">
        <Segmented
          value={s.equipMode}
          onChange={(equipMode) => (equipMode === 'perso' ? (set({ equipMode }), setEquipSheet(true)) : set({ equipMode }))}
          options={[
            { value: 'mes', label: 'Ma salle' },
            { value: 'tout', label: 'Tout' },
            { value: 'perso', label: 'Choisir' },
          ]}
        />
        <p className="mt-2 text-sm text-muted">
          {s.equipMode === 'mes' && `${profile.availableEquipment.length} équipements de votre profil.`}
          {s.equipMode === 'tout' && 'Tous les équipements d’une salle Basic-Fit classique.'}
          {s.equipMode === 'perso' && (
            <button type="button" className="font-semibold text-sage-strong underline" onClick={() => setEquipSheet(true)}>
              {s.custom.length} équipements choisis — modifier
            </button>
          )}
        </p>
      </Question>

      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-20 mx-auto max-w-lg px-5">
        <div className="rounded-3xl bg-bg/80 p-2 backdrop-blur-xl">
          <Button block size="xl" icon={<Sparkles size={20} />} disabled={!canGenerate} onClick={generate}>
            {canGenerate ? `Générer ma séance · ${s.duration} min` : 'Choisissez au moins une zone'}
          </Button>
        </div>
      </div>

      <Sheet open={equipSheet} onClose={() => setEquipSheet(false)} title="Matériel pour cette séance" footer={<Button block size="lg" onClick={() => setEquipSheet(false)}>Valider</Button>}>
        <EquipmentSection compact value={{ ...profile, availableEquipment: s.custom }} onChange={(p) => p.availableEquipment && set({ custom: p.availableEquipment })} />
      </Sheet>
    </main>
  )
}

function Question({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-3 flex items-center gap-2.5 font-display text-xl font-semibold">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-lavender-soft font-sans text-sm font-bold">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}
