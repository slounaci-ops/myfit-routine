import { Heart, Search, SlidersHorizontal, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExerciseRow } from '../components/ExerciseRow'
import { matchesQuery } from '../components/ExercisePicker'
import { Badge, Button, Chip, cx, inputClass, PageHeader, Sheet } from '../components/ui'
import { EQUIPMENT, EQUIPMENT_IDS } from '../data/equipment'
import { CATEGORY_LABEL, DIFFICULTY_LABEL, EXERCISES, exerciseEquipment } from '../data/exercises'
import { MUSCLES, MUSCLE_IDS } from '../data/muscles'
import type { EquipmentId, Exercise, MuscleId } from '../data/types'
import { useProfile } from '../hooks/data'

interface Filters {
  muscles: MuscleId[]
  equipment: EquipmentId[]
  difficulty: (1 | 2 | 3)[]
  category: Exercise['category'][]
  favorites: boolean
  mine: boolean
}
const EMPTY: Filters = { muscles: [], equipment: [], difficulty: [], category: [], favorites: false, mine: false }

function toggle<T>(arr: T[], v: T): T[] {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]
}

export default function Exercises() {
  const profile = useProfile()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [f, setF] = useState<Filters>(EMPTY)
  const [open, setOpen] = useState(false)

  const list = useMemo(() => {
    if (!profile) return []
    return EXERCISES.filter(
      (e) =>
        matchesQuery(e, q) &&
        (!f.muscles.length || f.muscles.some((m) => e.primary.includes(m))) &&
        (!f.equipment.length || exerciseEquipment(e).some((x) => f.equipment.includes(x))) &&
        (!f.difficulty.length || f.difficulty.includes(e.difficulty)) &&
        (!f.category.length || f.category.includes(e.category)) &&
        (!f.favorites || profile.favoriteExercises.includes(e.id)) &&
        (!f.mine || exerciseEquipment(e).every((x) => profile.availableEquipment.includes(x) || x === 'poids_corps' || x === 'tapis_sol')),
    )
  }, [q, f, profile])

  if (!profile) return null
  const count = f.muscles.length + f.equipment.length + f.difficulty.length + f.category.length + (f.favorites ? 1 : 0) + (f.mine ? 1 : 0)

  return (
    <main className="pb-nav px-5">
      <PageHeader title="Exercices" subtitle={`${EXERCISES.length} exercices adaptés aux salles Basic-Fit`} />
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input className={inputClass + ' pl-11'} type="search" placeholder="Rechercher (nom, muscle…)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un exercice" />
        </div>
        <Button variant="secondary" className="relative !h-[50px] !px-4" onClick={() => setOpen(true)} aria-label="Filtres">
          <SlidersHorizontal size={20} />
          {count > 0 && <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-lavender text-xs text-white">{count}</span>}
        </Button>
      </div>
      <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1">
        <Chip selected={f.favorites} onClick={() => setF({ ...f, favorites: !f.favorites })} className="shrink-0" tone="lavender">
          <Heart size={14} /> Favoris
        </Chip>
        <Chip selected={f.mine} onClick={() => setF({ ...f, mine: !f.mine })} className="shrink-0">
          Ma salle
        </Chip>
        {(['force', 'cardio', 'gainage', 'etirement'] as const).map((c) => (
          <Chip key={c} selected={f.category.includes(c)} onClick={() => setF({ ...f, category: toggle(f.category, c) })} className="shrink-0">
            {CATEGORY_LABEL[c]}
          </Chip>
        ))}
      </div>
      {count > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {f.muscles.map((m) => <Badge key={m}>{MUSCLES[m].short}</Badge>)}
          {f.equipment.map((m) => <Badge key={m} tone="sand">{EQUIPMENT[m].label}</Badge>)}
          {f.difficulty.map((d) => <Badge key={d} tone="lavender">{DIFFICULTY_LABEL[d]}</Badge>)}
          <button type="button" className="ml-1 inline-flex items-center gap-1 text-sm font-semibold text-sage-strong" onClick={() => setF(EMPTY)}>
            <X size={14} /> Effacer
          </button>
        </div>
      )}
      <p className="mb-2 mt-3 text-sm text-muted">{list.length} résultat{list.length > 1 ? 's' : ''}</p>
      <div className="space-y-2.5">
        {list.map((e) => (
          <ExerciseRow key={e.id} ex={e} favorite={profile.favoriteExercises.includes(e.id)} onClick={() => nav(`/exercices/${e.id}`)} />
        ))}
        {!list.length && <p className="py-10 text-center text-muted">Aucun exercice ne correspond à ces critères.</p>}
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="Filtres" footer={<div className="flex gap-3"><Button variant="secondary" size="lg" onClick={() => setF(EMPTY)}>Réinitialiser</Button><Button block size="lg" onClick={() => setOpen(false)}>Voir {list.length} exercices</Button></div>}>
        <FilterGroup title="Muscle">
          {MUSCLE_IDS.map((m) => (
            <Chip key={m} selected={f.muscles.includes(m)} onClick={() => setF({ ...f, muscles: toggle(f.muscles, m) })}>
              {MUSCLES[m].label}
            </Chip>
          ))}
        </FilterGroup>
        <FilterGroup title="Équipement">
          {EQUIPMENT_IDS.map((m) => (
            <Chip key={m} selected={f.equipment.includes(m)} onClick={() => setF({ ...f, equipment: toggle(f.equipment, m) })}>
              {EQUIPMENT[m].label}
            </Chip>
          ))}
        </FilterGroup>
        <FilterGroup title="Difficulté">
          {([1, 2, 3] as const).map((d) => (
            <Chip key={d} selected={f.difficulty.includes(d)} onClick={() => setF({ ...f, difficulty: toggle(f.difficulty, d) })}>
              {DIFFICULTY_LABEL[d]}
            </Chip>
          ))}
        </FilterGroup>
        <FilterGroup title="Type d’exercice">
          {(Object.keys(CATEGORY_LABEL) as Exercise['category'][]).map((c) => (
            <Chip key={c} selected={f.category.includes(c)} onClick={() => setF({ ...f, category: toggle(f.category, c) })}>
              {CATEGORY_LABEL[c]}
            </Chip>
          ))}
        </FilterGroup>
      </Sheet>
    </main>
  )
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={cx('mb-5')}>
      <p className="mb-2 font-semibold">{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
