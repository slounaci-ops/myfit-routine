import { Check, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EXERCISES } from '../data/exercises'
import { MUSCLES, MUSCLE_IDS } from '../data/muscles'
import type { Exercise, MuscleId } from '../data/types'
import { ExerciseRow } from './ExerciseRow'
import { Button, Chip, inputClass, Sheet } from './ui'

export function normalize(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

export function matchesQuery(e: Exercise, q: string) {
  if (!q) return true
  const n = normalize(q)
  return normalize(`${e.nameFr} ${e.nameEn} ${e.primary.map((m) => MUSCLES[m].label).join(' ')}`).includes(n)
}

/** Sélection d'un ou plusieurs exercices dans la bibliothèque */
export function ExercisePicker({
  open,
  onClose,
  title,
  multiple,
  initial = [],
  onDone,
  filter,
}: {
  open: boolean
  onClose: () => void
  title: string
  multiple?: boolean
  initial?: string[]
  onDone: (ids: string[]) => void
  filter?: (e: Exercise) => boolean
}) {
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<MuscleId | null>(null)
  const [sel, setSel] = useState<string[]>(initial)
  const list = useMemo(
    () => EXERCISES.filter((e) => (!filter || filter(e)) && matchesQuery(e, q) && (!muscle || e.primary.includes(muscle))),
    [q, muscle, filter],
  )
  const toggle = (id: string) => {
    if (!multiple) {
      onDone([id])
      onClose()
      return
    }
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        multiple ? (
          <Button block size="lg" onClick={() => (onDone(sel), onClose())}>
            Valider ({sel.length})
          </Button>
        ) : undefined
      }
    >
      <div className="relative mb-3">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input className={inputClass + ' pl-11'} placeholder="Rechercher un exercice" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="no-scrollbar -mx-5 mb-3 flex gap-2 overflow-x-auto px-5">
        <Chip selected={!muscle} onClick={() => setMuscle(null)}>
          Tous
        </Chip>
        {MUSCLE_IDS.map((m) => (
          <Chip key={m} selected={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)} className="shrink-0">
            {MUSCLES[m].short}
          </Chip>
        ))}
      </div>
      <div className="space-y-2.5">
        {list.map((e) => (
          <ExerciseRow
            key={e.id}
            ex={e}
            onClick={() => toggle(e.id)}
            selected={sel.includes(e.id)}
            right={multiple ? <span className={`flex h-7 w-7 items-center justify-center rounded-full border ${sel.includes(e.id) ? 'border-sage-strong bg-sage-strong text-on-accent' : 'border-line'}`}>{sel.includes(e.id) && <Check size={16} />}</span> : undefined}
          />
        ))}
        {!list.length && <p className="py-6 text-center text-muted">Aucun exercice trouvé.</p>}
      </div>
    </Sheet>
  )
}
