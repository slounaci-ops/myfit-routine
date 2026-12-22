import { Check, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { getFood } from '../data/foods'
import type { Profile } from '../db/models'
import { DEFAULT_BANNED } from '../db/profile'
import { HIDDEN_SOURCES, normalize } from '../engine/restrictions'
import { ACTIVITY } from '../engine/targets'
import { parseDecimal } from '../lib/format'
import { Button, Chip, cx, Field, inputClass, Segmented, Stepper } from './ui'

type Props = { value: Profile; onChange: (p: Partial<Profile>) => void }

export function AboutSection({ value, onChange }: Props) {
  return (
    <div className="space-y-4">
      <Field label="Prénom">
        <input className={inputClass} value={value.firstName} placeholder="Votre prénom" onChange={(e) => onChange({ firstName: e.target.value })} />
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-semibold">Calcul basé sur un métabolisme</p>
        <Segmented
          value={value.sex ?? ('' as never)}
          onChange={(sex) => onChange({ sex })}
          options={[
            { value: 'femme', label: 'Féminin' },
            { value: 'homme', label: 'Masculin' },
          ]}
        />
        <p className="mt-1 text-xs text-muted">Sert uniquement à la formule de calcul des besoins énergétiques.</p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Âge">
          <input className={inputClass} inputMode="numeric" value={value.age ?? ''} placeholder="—" onChange={(e) => onChange({ age: parseDecimal(e.target.value) })} />
        </Field>
        <Field label="Taille (cm)">
          <input className={inputClass} inputMode="numeric" value={value.heightCm ?? ''} placeholder="—" onChange={(e) => onChange({ heightCm: parseDecimal(e.target.value) })} />
        </Field>
        <Field label="Poids (kg)">
          <input className={inputClass} inputMode="decimal" value={value.weightKg ?? ''} placeholder="—" onChange={(e) => onChange({ weightKg: parseDecimal(e.target.value) })} />
        </Field>
      </div>
      <p className="text-sm text-muted">Ces informations restent sur votre téléphone et servent seulement à estimer vos besoins.</p>
    </div>
  )
}

export function GoalSection({ value, onChange }: Props) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-semibold">Niveau d’activité</p>
        {(Object.keys(ACTIVITY) as (keyof typeof ACTIVITY)[]).map((k) => (
          <button key={k} type="button" onClick={() => onChange({ activity: k })} className={cx('flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left', value.activity === k ? 'border-sage-strong bg-sage-soft' : 'border-line bg-surface')}>
            <span>
              <span className="block font-semibold">{ACTIVITY[k].label}</span>
              <span className="text-sm text-muted">{ACTIVITY[k].hint}</span>
            </span>
            {value.activity === k && <Check className="text-sage-strong" size={20} />}
          </button>
        ))}
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">Objectif</p>
        <Segmented
          value={value.goal}
          onChange={(goal) => onChange({ goal })}
          options={[
            { value: 'perte', label: 'Perte douce' },
            { value: 'maintien', label: 'Équilibre' },
            { value: 'muscle', label: 'Muscle' },
          ]}
        />
        {value.goal === 'perte' && (
          <div className="mt-3">
            <Segmented
              value={value.pace}
              onChange={(pace) => onChange({ pace })}
              options={[
                { value: 'douce', label: 'Très progressive (−10 %)' },
                { value: 'moderee', label: 'Progressive (−15 %)' },
              ]}
            />
          </div>
        )}
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">Repas par jour</p>
        <Segmented
          value={value.meals}
          onChange={(meals) => onChange({ meals })}
          options={[
            { value: 3, label: '3 repas' },
            { value: 4, label: '3 repas + collation' },
          ]}
        />
      </div>
    </div>
  )
}

export function DietSection({ value, onChange }: Props) {
  const [txt, setTxt] = useState('')
  const add = () => {
    const t = txt.trim().toLowerCase()
    if (t && !value.banned.map(normalize).includes(normalize(t))) onChange({ banned: [...value.banned, t] })
    setTxt('')
  }
  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-sage-soft p-4 text-[15px]">
        <p className="font-semibold">🕌 Halal & sans alcool — toujours actif</p>
        <p className="mt-1 text-sm">
          Aucun produit à base de porc ni d’alcool dans la base et les menus. Les produits scannés sont analysés (porc, alcool, gélatine, présure…). Les viandes sont signalées pour penser à la certification halal.
        </p>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">Produits laitiers</p>
        <Segmented
          value={value.dairyMode}
          onChange={(dairyMode) => onChange({ dairyMode })}
          options={[
            { value: 'libre', label: 'Sans limite' },
            { value: 'limiter', label: 'À limiter' },
            { value: 'eviter', label: 'À éviter' },
          ]}
        />
        {value.dairyMode === 'limiter' && (
          <div className="mt-3">
            <Stepper label="Maximum par jour" value={value.dairyMax} min={0} max={5} onChange={(dairyMax) => onChange({ dairyMax })} />
          </div>
        )}
        <p className="mt-1.5 text-xs text-muted">Les menus en tiennent compte et l’application vous le rappelle gentiment, sans jamais vous bloquer.</p>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">Ingrédients bannis</p>
        <div className="flex flex-wrap gap-2">
          {value.banned.map((b) => (
            <span key={b} className="inline-flex items-center gap-1 rounded-full bg-rose-soft py-1.5 pl-3 pr-1.5 text-sm font-semibold">
              🚫 {b}
              <button type="button" aria-label={`Retirer ${b}`} className="rounded-full p-1 hover:bg-white/40" onClick={() => onChange({ banned: value.banned.filter((x) => x !== b) })}>
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <input className={inputClass} value={txt} placeholder="Ajouter (ex. champignons)" onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} aria-label="Ingrédient à bannir" />
          <Button size="lg" variant="soft" onClick={add} aria-label="Ajouter l’ingrédient banni">
            <Plus size={18} />
          </Button>
        </div>
        {DEFAULT_BANNED.some((b) => !value.banned.includes(b)) && (
          <div className="mt-2 flex gap-2">
            {DEFAULT_BANNED.filter((b) => !value.banned.includes(b)).map((b) => (
              <Chip key={b} onClick={() => onChange({ banned: [...value.banned, b] })}>
                + {b}
              </Chip>
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-muted">
          Détection aussi dans les mélanges qui les cachent : {Object.entries(HIDDEN_SOURCES).filter(([k]) => value.banned.map(normalize).includes(k)).map(([k, v]) => `${k} → ${v.filter((x) => x !== k).slice(0, 5).join(', ')}…`).join(' ; ') || '—'}
        </p>
      </div>
      {value.dislikedFoods.length > 0 && (
        <div>
          <p className="mb-1.5 text-sm font-semibold">Aliments que je n’aime pas</p>
          <div className="flex flex-wrap gap-2">
            {value.dislikedFoods.map((id) => (
              <span key={id} className="inline-flex items-center gap-1 rounded-full bg-surface-2 py-1.5 pl-3 pr-1.5 text-sm">
                {getFood(id)?.name ?? id}
                <button type="button" aria-label="Retirer" className="rounded-full p-1" onClick={() => onChange({ dislikedFoods: value.dislikedFoods.filter((x) => x !== id) })}>
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
