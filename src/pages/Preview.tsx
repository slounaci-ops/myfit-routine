import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Heart,
  Info,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Shuffle,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MachineVisual } from '../components/EquipmentArt'
import { ExercisePicker } from '../components/ExercisePicker'
import { ExerciseRow } from '../components/ExerciseRow'
import { Badge, Button, Card, EmptyState, Field, IconButton, inputClass, PageHeader, Sheet, Stepper, useUI } from '../components/ui'
import { EQUIPMENT_IDS, EQUIPMENT } from '../data/equipment'
import { getExercise } from '../data/exercises'
import { MUSCLES } from '../data/muscles'
import { db } from '../db/db'
import { saveDraft, saveTemplate, startSession } from '../db/actions'
import type { Phase, PlanItem, SessionPlan } from '../db/models'
import { alternativesFor, generateSession, itemForExercise, planDuration, recomputeEst, replaceItem } from '../engine/generator'
import { suggestNext } from '../engine/progression'
import { useActiveSession, useProfile, useSessions } from '../hooks/data'
import { repsLabel, secondsLabel } from '../lib/format'
import { genContext } from '../lib/session'

export const PHASE_LABEL: Record<Phase, string> = {
  echauffement: 'Échauffement',
  principal: 'Exercices principaux',
  cardio: 'Cardio',
  retour: 'Retour au calme',
}
const PHASES: Phase[] = ['echauffement', 'principal', 'cardio', 'retour']

export default function Preview() {
  const draft = useLiveQuery(async () => (await db.kv.get('draft'))?.value as { plan: SessionPlan; plannedId?: string; templateId?: string } | undefined, [])
  const profile = useProfile()
  const sessions = useSessions()
  const active = useActiveSession()
  const nav = useNavigate()
  const { toast, confirm } = useUI()
  const [replaceFor, setReplaceFor] = useState<PlanItem | null>(null)
  const [editFor, setEditFor] = useState<PlanItem | null>(null)
  const [adding, setAdding] = useState(false)
  const [library, setLibrary] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const [name, setName] = useState('')

  if (draft === undefined || !profile || !sessions) return null
  if (!draft) {
    return (
      <main className="pb-nav px-5">
        <PageHeader title="Aperçu" back="/entrainement" />
        <EmptyState title="Aucune séance en préparation" text="Créez une séance pour la retrouver ici." action={<Button onClick={() => nav('/entrainement/creer')}>Créer ma séance</Button>} />
      </main>
    )
  }
  const plan = draft.plan
  const equipment = plan.equipment ?? profile.availableEquipment
  const update = (p: SessionPlan) => saveDraft(p, { plannedId: draft.plannedId, templateId: draft.templateId })
  const setItems = (items: PlanItem[]) => update({ ...plan, items })

  const move = (uid: string, dir: -1 | 1) => {
    const items = [...plan.items]
    const i = items.findIndex((x) => x.uid === uid)
    const j = i + dir
    if (j < 0 || j >= items.length) return
    ;[items[i], items[j]] = [items[j], items[i]]
    // l'élément prend la phase de son nouveau voisin si on change de bloc
    if (items[i].phase !== items[j].phase) items[j] = { ...items[j], phase: items[i].phase }
    setItems(items)
  }
  const remove = (uid: string) => setItems(plan.items.filter((x) => x.uid !== uid))
  const replace = (uid: string, exerciseId: string) => {
    setItems(plan.items.map((x) => (x.uid === uid ? replaceItem(x, exerciseId, plan, profile.level) : x)))
  }
  const shuffleOne = (it: PlanItem) => {
    const alts = alternativesFor(it.exerciseId, { equipment, avoided: profile.avoidedExercises, excludeIds: plan.items.map((x) => x.exerciseId), level: profile.level })
    if (!alts.length) return toast('Pas d’autre exercice équivalent disponible')
    const pick = alts[Math.floor(Math.random() * Math.min(4, alts.length))]
    replace(it.uid, pick.id)
    toast(`Remplacé par « ${pick.nameFr} »`)
  }
  const regenerate = async () => {
    if (plan.type === 'personnalisee' && !plan.zones.length) return nav('/entrainement/creer')
    const ok = plan.items.length === 0 || (await confirm({ title: 'Régénérer la séance ?', text: 'Une nouvelle proposition remplacera la séance actuelle.', confirmLabel: 'Régénérer' }))
    if (!ok) return
    const next = generateSession(
      { durationMin: plan.durationMin, type: plan.type, zones: plan.type === 'personnalisee' ? plan.zones : [], dayGoal: plan.dayGoal, energy: plan.energy, intensity: plan.intensity, equipment: equipment.length ? equipment : EQUIPMENT_IDS },
      genContext(profile, sessions, { exclude: plan.items.map((i) => i.exerciseId) }),
    )
    await update({ ...next, title: plan.title })
    toast('Nouvelle séance proposée ✨')
  }
  const start = async () => {
    if (active) {
      const ok = await confirm({ title: 'Une séance est déjà en cours', text: 'Démarrer celle-ci remplacera la séance en cours (non enregistrée).', confirmLabel: 'Remplacer' })
      if (!ok) return
    }
    await startSession(plan, draft.plannedId)
    nav('/seance')
  }
  const saveFav = async () => {
    await saveTemplate(plan, name.trim() || plan.title, true)
    setSaveOpen(false)
    toast('Séance enregistrée dans vos favoris 💜')
  }

  const total = planDuration(plan.items)

  return (
    <main className="px-5 pb-[calc(env(safe-area-inset-bottom)+11rem)]">
      <PageHeader
        title={plan.title}
        subtitle={`${plan.items.length} exercices · env. ${total} min`}
        back
        right={
          <IconButton label="Enregistrer en favori" className="bg-surface shadow-soft" onClick={() => (setName(plan.title), setSaveOpen(true))}>
            <Heart size={20} />
          </IconButton>
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        <Badge tone="lavender">
          <Clock size={12} /> {plan.durationMin} min
        </Badge>
        <Badge tone="sand">Intensité {plan.intensity === 'douce' ? 'douce' : plan.intensity === 'moderee' ? 'modérée' : 'soutenue'}</Badge>
        {plan.zones.slice(0, 6).map((z) => (
          <Badge key={z}>{MUSCLES[z].short}</Badge>
        ))}
      </div>

      {plan.notes.map((n, i) => (
        <div key={i} className="mb-3 flex gap-2.5 rounded-2xl bg-lavender-soft p-3.5 text-sm">
          <Info size={18} className="mt-0.5 shrink-0" />
          <p>{n}</p>
        </div>
      ))}

      <div className="mb-2 flex gap-2">
        <Button variant="secondary" size="sm" icon={<RefreshCw size={15} />} onClick={regenerate}>
          Régénérer
        </Button>
        <Button variant="secondary" size="sm" icon={<Plus size={15} />} onClick={() => setLibrary(true)}>
          Ajouter
        </Button>
      </div>

      {!plan.items.length && (
        <EmptyState title="Séance vide" text="Ajoutez des exercices depuis la bibliothèque pour composer votre séance." action={<Button icon={<Plus size={16} />} onClick={() => setLibrary(true)}>Ajouter un exercice</Button>} />
      )}

      {PHASES.map((phase) => {
        const items = plan.items.filter((i) => i.phase === phase)
        if (!items.length) return null
        return (
          <section key={phase} className="mt-5">
            <h2 className="mb-2.5 flex items-baseline justify-between font-display text-lg font-semibold">
              {PHASE_LABEL[phase]}
              <span className="font-sans text-sm font-medium text-muted">{Math.round(items.reduce((a, b) => a + b.estMin, 0))} min</span>
            </h2>
            <div className="space-y-3">
              {items.map((it) => (
                <PlanItemCard
                  key={it.uid}
                  item={it}
                  hint={phase === 'principal' ? suggestNext(it.exerciseId, sessions).text : undefined}
                  alternative={alternativesFor(it.exerciseId, { equipment, avoided: profile.avoidedExercises, busyMachine: true, level: profile.level })[0]?.nameFr}
                  isFirst={plan.items[0].uid === it.uid}
                  isLast={plan.items[plan.items.length - 1].uid === it.uid}
                  onUp={() => move(it.uid, -1)}
                  onDown={() => move(it.uid, 1)}
                  onRemove={() => remove(it.uid)}
                  onReplace={() => setReplaceFor(it)}
                  onShuffle={() => shuffleOne(it)}
                  onEdit={() => setEditFor(it)}
                  onInfo={() => nav(`/exercices/${it.exerciseId}`)}
                />
              ))}
            </div>
          </section>
        )
      })}

      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-20 mx-auto max-w-lg px-5">
        <div className="rounded-3xl bg-bg/80 p-2 backdrop-blur-xl">
          <Button block size="xl" icon={<Play size={20} />} disabled={!plan.items.length} onClick={start}>
            Démarrer ma séance
          </Button>
        </div>
      </div>

      {/* Remplacement */}
      <Sheet open={!!replaceFor} onClose={() => setReplaceFor(null)} title="Remplacer l’exercice">
        {replaceFor && (
          <>
            <p className="mb-3 text-sm text-muted">Exercices équivalents disponibles avec votre matériel :</p>
            <div className="space-y-2.5">
              {alternativesFor(replaceFor.exerciseId, { equipment, avoided: profile.avoidedExercises, level: profile.level })
                .slice(0, 10)
                .map((e) => (
                  <ExerciseRow key={e.id} ex={e} onClick={() => (replace(replaceFor.uid, e.id), setReplaceFor(null))} />
                ))}
            </div>
            <Button variant="soft" block className="mt-4" onClick={() => (setAdding(true), setLibrary(true))}>
              Choisir dans toute la bibliothèque
            </Button>
          </>
        )}
      </Sheet>

      <ExercisePicker
        open={library}
        onClose={() => (setLibrary(false), setAdding(false))}
        title={adding && replaceFor ? 'Remplacer par…' : 'Ajouter un exercice'}
        onDone={([id]) => {
          if (adding && replaceFor) {
            replace(replaceFor.uid, id)
            setReplaceFor(null)
          } else {
            const it = itemForExercise(id, plan, profile.level)
            // insère avant le retour au calme
            const idx = plan.items.findIndex((x) => x.phase === 'retour')
            const items = [...plan.items]
            items.splice(idx === -1 ? items.length : idx, 0, it)
            setItems(items)
            toast('Exercice ajouté')
          }
          setAdding(false)
        }}
      />

      {/* Modification */}
      <EditItemSheet
        item={editFor}
        onClose={() => setEditFor(null)}
        onSave={(it) => (setItems(plan.items.map((x) => (x.uid === it.uid ? recomputeEst(it) : x))), setEditFor(null))}
      />

      <Sheet open={saveOpen} onClose={() => setSaveOpen(false)} title="Enregistrer en favori" footer={<Button block size="lg" onClick={saveFav}>Enregistrer</Button>}>
        <Field label="Nom de la séance">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <p className="mt-2 text-sm text-muted">Retrouvez-la dans l’onglet Entraînement et sur l’accueil.</p>
      </Sheet>
    </main>
  )
}

function PlanItemCard(p: {
  item: PlanItem
  hint?: string
  alternative?: string
  isFirst: boolean
  isLast: boolean
  onUp: () => void
  onDown: () => void
  onRemove: () => void
  onReplace: () => void
  onShuffle: () => void
  onEdit: () => void
  onInfo: () => void
}) {
  const ex = getExercise(p.item.exerciseId)
  if (!ex) return null
  const it = p.item
  const timed = !!it.timeSec
  return (
    <Card className="p-3">
      <div className="flex gap-3">
        <button type="button" onClick={p.onInfo} className="shrink-0" aria-label={`Voir la fiche ${ex.nameFr}`}>
          <MachineVisual id={ex.equipment} className="h-20 w-20" rounded="rounded-2xl" />
        </button>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={p.onInfo} className="text-left font-semibold leading-snug">
            {ex.nameFr}
          </button>
          <p className="text-sm text-muted">
            {EQUIPMENT[ex.equipment].label} · {ex.primary.map((m) => MUSCLES[m].short).join(', ')}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge tone="sage">
              {timed ? (it.sets > 1 ? `${it.sets} × ${secondsLabel(it.timeSec!)}` : secondsLabel(it.timeSec!)) : `${it.sets} × ${repsLabel(it.repsMin, it.repsMax)}${ex.unilateral ? ' /côté' : ''}`}
            </Badge>
            {it.restSec > 0 && <Badge tone="neutral">Repos {secondsLabel(it.restSec)}</Badge>}
            <Badge tone="neutral">≈ {it.estMin} min</Badge>
          </div>
        </div>
      </div>
      {it.note && <p className="mt-2.5 text-sm text-muted">💡 {it.note}</p>}
      {p.hint && <p className="mt-2.5 rounded-xl bg-sand-soft px-3 py-2 text-sm">⚖️ {p.hint}</p>}
      {p.alternative && <p className="mt-2 text-xs text-muted">Si la machine est occupée : {p.alternative}</p>}
      <div className="mt-2 flex items-center justify-between border-t border-line/60 pt-2">
        <div className="flex">
          <IconButton label="Monter" disabled={p.isFirst} onClick={p.onUp}>
            <ArrowUp size={18} />
          </IconButton>
          <IconButton label="Descendre" disabled={p.isLast} onClick={p.onDown}>
            <ArrowDown size={18} />
          </IconButton>
        </div>
        <div className="flex">
          <IconButton label="Proposer un autre exercice" onClick={p.onShuffle}>
            <Shuffle size={18} />
          </IconButton>
          <IconButton label="Remplacer" onClick={p.onReplace}>
            <Repeat size={18} />
          </IconButton>
          <IconButton label="Modifier" onClick={p.onEdit}>
            <Pencil size={18} />
          </IconButton>
          <IconButton label="Supprimer" onClick={p.onRemove} className="text-rose">
            <Trash2 size={18} />
          </IconButton>
        </div>
      </div>
    </Card>
  )
}

function EditItemSheet({ item, onClose, onSave }: { item: PlanItem | null; onClose: () => void; onSave: (it: PlanItem) => void }) {
  const [draft, setDraft] = useState<PlanItem | null>(null)
  const cur = draft && item && draft.uid === item.uid ? draft : item
  if (!cur) return <Sheet open={false} onClose={onClose}>{null}</Sheet>
  const set = (p: Partial<PlanItem>) => setDraft({ ...cur, ...p })
  const ex = getExercise(cur.exerciseId)
  return (
    <Sheet open={!!item} onClose={() => (setDraft(null), onClose())} title={ex?.nameFr} footer={<Button block size="lg" onClick={() => (onSave(cur), setDraft(null))}>Enregistrer</Button>}>
      <div className="space-y-4 py-2">
        <Stepper label="Séries" value={cur.sets} min={1} max={8} onChange={(v) => set({ sets: v })} />
        {cur.timeSec ? (
          <Stepper label="Durée (s)" value={cur.timeSec} min={10} max={3600} step={cur.timeSec >= 120 ? 60 : 5} onChange={(v) => set({ timeSec: v })} />
        ) : (
          <>
            <Stepper label="Répétitions min" value={cur.repsMin} min={1} max={50} onChange={(v) => set({ repsMin: v, repsMax: Math.max(v, cur.repsMax) })} />
            <Stepper label="Répétitions max" value={cur.repsMax} min={1} max={50} onChange={(v) => set({ repsMax: v, repsMin: Math.min(v, cur.repsMin) })} />
          </>
        )}
        <Stepper label="Récupération (s)" value={cur.restSec} min={0} max={300} step={15} onChange={(v) => set({ restSec: v })} />
      </div>
    </Sheet>
  )
}
