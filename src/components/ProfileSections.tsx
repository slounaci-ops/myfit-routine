import { Check, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { EQUIPMENT, EQUIPMENT_IDS, EQUIPMENT_KIND_LABEL, type EquipmentKind } from '../data/equipment'
import { getExercise } from '../data/exercises'
import { GOALS } from '../data/goals'
import { MUSCLES } from '../data/muscles'
import type { EquipmentId, MuscleId } from '../data/types'
import type { Profile } from '../db/models'
import { WEEKDAYS } from '../lib/dates'
import { parseDecimal } from '../lib/format'
import { BodyMap } from './BodyMap'
import { EquipmentIllustration } from './EquipmentArt'
import { ExercisePicker } from './ExercisePicker'
import { Button, Chip, cx, Field, inputClass, Segmented, Stepper } from './ui'

type Props = { value: Profile; onChange: (patch: Partial<Profile>) => void }

export function IdentitySection({ value, onChange }: Props) {
  return (
    <div className="space-y-4">
      <Field label="Prénom">
        <input className={inputClass} value={value.firstName} placeholder="Votre prénom" autoComplete="given-name" onChange={(e) => onChange({ firstName: e.target.value })} />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Âge">
          <input className={inputClass} inputMode="numeric" placeholder="—" value={value.age ?? ''} onChange={(e) => onChange({ age: parseDecimal(e.target.value) })} />
        </Field>
        <Field label="Taille (cm)">
          <input className={inputClass} inputMode="numeric" placeholder="—" value={value.heightCm ?? ''} onChange={(e) => onChange({ heightCm: parseDecimal(e.target.value) })} />
        </Field>
        <Field label="Poids (kg)">
          <input className={inputClass} inputMode="decimal" placeholder="Facultatif" value={value.weightKg ?? ''} onChange={(e) => onChange({ weightKg: parseDecimal(e.target.value) })} />
        </Field>
      </div>
      <p className="text-sm text-muted">Toutes ces informations sont facultatives et restent uniquement sur votre appareil.</p>
    </div>
  )
}

const LEVELS: { id: Profile['level']; label: string; hint: string }[] = [
  { id: 'debutant', label: 'Débutante', hint: 'Je découvre ou je reprends le sport' },
  { id: 'intermediaire', label: 'Intermédiaire', hint: 'Je pratique régulièrement depuis quelques mois' },
  { id: 'avance', label: 'Confirmée', hint: 'Je maîtrise la plupart des exercices' },
]
const EXPERIENCE: { id: Profile['gymExperience']; label: string }[] = [
  { id: 'jamais', label: 'Jamais' },
  { id: 'moins_6_mois', label: '< 6 mois' },
  { id: '6_24_mois', label: '6 mois à 2 ans' },
  { id: 'plus_2_ans', label: '> 2 ans' },
]

export function LevelSection({ value, onChange }: Props) {
  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <p className="text-sm font-semibold">Niveau sportif</p>
        {LEVELS.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => onChange({ level: l.id, beginnerMode: l.id === 'debutant' ? true : value.beginnerMode })}
            className={cx('flex w-full items-center justify-between rounded-3xl border p-4 text-left transition', value.level === l.id ? 'border-sage-strong bg-sage-soft' : 'border-line bg-surface')}
          >
            <span>
              <span className="block font-semibold">{l.label}</span>
              <span className="text-sm text-muted">{l.hint}</span>
            </span>
            {value.level === l.id && <Check className="text-sage-strong" />}
          </button>
        ))}
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold">Expérience en salle</p>
        <div className="flex flex-wrap gap-2">
          {EXPERIENCE.map((x) => (
            <Chip key={x.id} selected={value.gymExperience === x.id} onClick={() => onChange({ gymExperience: x.id })}>
              {x.label}
            </Chip>
          ))}
        </div>
      </div>
    </div>
  )
}

export function RhythmSection({ value, onChange }: Props) {
  const toggleDay = (d: number) => {
    const days = value.trainingDays.includes(d) ? value.trainingDays.filter((x) => x !== d) : [...value.trainingDays, d].sort()
    onChange({ trainingDays: days })
  }
  return (
    <div className="space-y-6">
      <Stepper label="Séances par semaine" value={value.sessionsPerWeek} min={1} max={7} onChange={(v) => onChange({ sessionsPerWeek: v })} />
      <div>
        <p className="mb-2 font-medium">Durée moyenne disponible</p>
        <div className="flex flex-wrap gap-2">
          {[15, 20, 30, 45, 60, 75, 90].map((d) => (
            <Chip key={d} selected={value.avgDuration === d} onClick={() => onChange({ avgDuration: d })}>
              {d} min
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 font-medium">Jours d’entraînement préférés</p>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((w, i) => (
            <button
              key={w}
              type="button"
              aria-pressed={value.trainingDays.includes(i)}
              onClick={() => toggleDay(i)}
              className={cx(
                'flex h-12 flex-col items-center justify-center rounded-2xl text-sm font-semibold transition',
                value.trainingDays.includes(i) ? 'bg-sage-strong text-on-accent dark:bg-sage' : 'bg-surface-2 text-muted',
              )}
            >
              {w.slice(0, 3)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">Simple indication : vous restez libre de vous entraîner quand vous voulez.</p>
      </div>
    </div>
  )
}

export function GoalsSection({ value, onChange }: Props) {
  const toggle = (id: (typeof GOALS)[number]['id']) =>
    onChange({ goals: value.goals.includes(id) ? value.goals.filter((g) => g !== id) : [...value.goals, id] })
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {GOALS.map((g) => {
        const on = value.goals.includes(g.id)
        return (
          <button
            key={g.id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(g.id)}
            className={cx(
              'flex min-h-20 flex-col items-start justify-between rounded-3xl border p-3.5 text-left text-sm font-semibold leading-snug transition active:scale-[0.98]',
              on ? 'border-sage-strong bg-sage-soft' : 'border-line bg-surface',
            )}
          >
            <span className="text-xl">{g.emoji}</span>
            {g.label}
          </button>
        )
      })}
    </div>
  )
}

export function ZonesSection({ value, onChange }: Props) {
  const toggle = (m: MuscleId) =>
    onChange({ priorityZones: value.priorityZones.includes(m) ? value.priorityZones.filter((x) => x !== m) : [...value.priorityZones, m] })
  return (
    <div>
      <BodyMap selected={value.priorityZones} onToggle={toggle} />
      <ZoneChips selected={value.priorityZones} onToggle={toggle} />
    </div>
  )
}

export function ZoneChips({ selected, onToggle }: { selected: MuscleId[]; onToggle: (m: MuscleId) => void }) {
  return (
    <div className="mt-4 flex flex-wrap justify-center gap-2">
      {(Object.keys(MUSCLES) as MuscleId[]).map((m) => (
        <Chip key={m} selected={selected.includes(m)} onClick={() => onToggle(m)} className="min-h-9 px-3 py-1.5 text-[13px]">
          {MUSCLES[m].label}
        </Chip>
      ))}
    </div>
  )
}

export function PreferencesSection({ value, onChange }: Props) {
  const [picker, setPicker] = useState<'liked' | 'avoided' | null>(null)
  const list = (ids: string[], key: 'likedExercises' | 'avoidedExercises') => (
    <div className="flex flex-wrap gap-2">
      {ids.map((id) => (
        <span key={id} className="inline-flex items-center gap-1 rounded-full bg-surface-2 py-1.5 pl-3 pr-1.5 text-sm">
          {getExercise(id)?.nameFr ?? id}
          <button type="button" aria-label="Retirer" className="rounded-full p-1 hover:bg-line" onClick={() => onChange({ [key]: ids.filter((x) => x !== id) })}>
            <X size={14} />
          </button>
        </span>
      ))}
    </div>
  )
  return (
    <div className="space-y-6">
      <div>
        <p className="mb-2 font-semibold">Exercices que j’apprécie</p>
        {list(value.likedExercises, 'likedExercises')}
        <Button variant="soft" size="sm" className="mt-2" icon={<Plus size={16} />} onClick={() => setPicker('liked')}>
          Ajouter
        </Button>
      </div>
      <div>
        <p className="mb-2 font-semibold">Exercices à éviter</p>
        {list(value.avoidedExercises, 'avoidedExercises')}
        <Button variant="soft" size="sm" className="mt-2" icon={<Plus size={16} />} onClick={() => setPicker('avoided')}>
          Ajouter
        </Button>
        <p className="mt-1 text-sm text-muted">Ils ne seront jamais proposés dans vos séances.</p>
      </div>
      <Field label="Limitations physiques éventuelles" hint="Note personnelle (ex. genou fragile). Pensez aussi à ajouter les exercices concernés dans « à éviter ».">
        <textarea className={inputClass + ' min-h-24'} value={value.limitations} placeholder="Facultatif" onChange={(e) => onChange({ limitations: e.target.value })} />
      </Field>
      <ExercisePicker
        key={picker ?? 'none'}
        open={!!picker}
        multiple
        onClose={() => setPicker(null)}
        title={picker === 'liked' ? 'Exercices appréciés' : 'Exercices à éviter'}
        initial={picker === 'liked' ? value.likedExercises : value.avoidedExercises}
        onDone={(ids) => onChange(picker === 'liked' ? { likedExercises: ids } : { avoidedExercises: ids })}
      />
    </div>
  )
}

export function EquipmentSection({ value, onChange, compact }: Props & { compact?: boolean }) {
  const kinds = [...new Set(EQUIPMENT_IDS.map((e) => EQUIPMENT[e].kind))] as EquipmentKind[]
  const toggle = (id: EquipmentId) =>
    onChange({ availableEquipment: value.availableEquipment.includes(id) ? value.availableEquipment.filter((x) => x !== id) : [...value.availableEquipment, id] })
  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        <Button size="sm" variant="soft" onClick={() => onChange({ availableEquipment: [...EQUIPMENT_IDS] })}>
          Tout sélectionner
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onChange({ availableEquipment: ['poids_corps', 'tapis_sol'] })}>
          Tout désélectionner
        </Button>
      </div>
      {kinds.map((k) => (
        <div key={k}>
          <p className="mb-2 text-sm font-semibold text-muted">{EQUIPMENT_KIND_LABEL[k]}</p>
          <div className="grid grid-cols-2 gap-2.5">
            {EQUIPMENT_IDS.filter((e) => EQUIPMENT[e].kind === k).map((id) => {
              const on = value.availableEquipment.includes(id)
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(id)}
                  className={cx('relative flex flex-col items-start gap-1 rounded-3xl border p-3 text-left text-sm font-semibold transition', on ? 'border-sage-strong bg-sage-soft' : 'border-line bg-surface opacity-70')}
                >
                  {!compact && (
                    <span className="block h-14 w-full">
                      <EquipmentIllustration id={id} />
                    </span>
                  )}
                  {EQUIPMENT[id].label}
                  {on && <Check size={16} className="absolute right-3 top-3 text-sage-strong" />}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

export function ThemeSelect({ value, onChange }: Props) {
  return (
    <Segmented
      value={value.theme}
      onChange={(theme) => onChange({ theme })}
      options={[
        { value: 'clair', label: 'Clair' },
        { value: 'sombre', label: 'Sombre' },
        { value: 'systeme', label: 'Auto' },
      ]}
    />
  )
}
