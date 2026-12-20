import { AlertTriangle, Heart, Plus, Trash2, Wind } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BodySvg } from '../components/BodyMap'
import { MachineVisual } from '../components/EquipmentArt'
import { ExerciseRow } from '../components/ExerciseRow'
import { MovementIllustration } from '../components/MovementArt'
import { PhotoInput } from '../components/PhotoInput'
import { Badge, Button, Card, EmptyState, IconButton, PageHeader, SectionTitle, Segmented, useUI } from '../components/ui'
import { EQUIPMENT } from '../data/equipment'
import { CATEGORY_LABEL, DIFFICULTY_LABEL, getExercise } from '../data/exercises'
import { MUSCLES } from '../data/muscles'
import { db, uid } from '../db/db'
import { getDraft, saveDraft } from '../db/actions'
import { saveProfile } from '../db/profile'
import { alternativesFor, itemForExercise, uidItem } from '../engine/generator'
import { exerciseHistory, suggestNext } from '../engine/progression'
import { loadSeries } from '../engine/stats'
import { useMachinePhotos, useProfile, useSessions } from '../hooks/data'
import { formatShortDate } from '../lib/dates'
import { formatKg, secondsLabel } from '../lib/format'

export default function ExerciseDetail() {
  const { id } = useParams()
  const ex = getExercise(id ?? '')
  const profile = useProfile()
  const sessions = useSessions()
  const photos = useMachinePhotos()
  const nav = useNavigate()
  const { toast, confirm } = useUI()
  const [view, setView] = useState<'machine' | 'mouvement'>('mouvement')

  if (!ex) return <main className="px-5"><PageHeader title="Exercice introuvable" back /></main>
  if (!profile || !sessions) return null
  const fav = profile.favoriteExercises.includes(ex.id)
  const photo = photos?.find((p) => p.equipmentId === ex.equipment)
  const hist = exerciseHistory(ex.id, sessions).slice(0, 5)
  const series = loadSeries(ex.id, sessions)
  const alts = alternativesFor(ex.id, { equipment: profile.availableEquipment, avoided: [], level: profile.level }).slice(0, 4)
  const listedAlts = ex.alternatives.map(getExercise).filter(Boolean)
  const heatSel = [...ex.primary]

  const addToSession = async () => {
    const d = await getDraft()
    const plan = d?.plan ?? {
      id: uidItem(),
      title: 'Ma séance',
      type: 'personnalisee' as const,
      durationMin: profile.avgDuration,
      zones: [],
      dayGoal: 'tonification' as const,
      energy: 2 as const,
      intensity: 'moderee' as const,
      items: [],
      createdAt: new Date().toISOString(),
      notes: [],
    }
    const it = itemForExercise(ex.id, plan, profile.level)
    const idx = plan.items.findIndex((x) => x.phase === 'retour')
    plan.items.splice(idx === -1 ? plan.items.length : idx, 0, it)
    await saveDraft(plan, { plannedId: d?.plannedId, templateId: d?.templateId })
    toast('Ajouté à la séance en préparation')
    nav('/entrainement/apercu')
  }

  return (
    <main className="pb-nav px-5">
      <PageHeader
        title={ex.nameFr}
        subtitle={ex.nameEn}
        back
        right={
          <IconButton
            label={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            className="bg-surface shadow-soft"
            onClick={() => saveProfile({ favoriteExercises: fav ? profile.favoriteExercises.filter((x) => x !== ex.id) : [...profile.favoriteExercises, ex.id] })}
          >
            <Heart size={20} className={fav ? 'fill-rose text-rose' : ''} />
          </IconButton>
        }
      />

      <div className="relative">
        {view === 'machine' ? (
          <MachineVisual id={ex.equipment} className="aspect-[4/3] w-full" showCaption />
        ) : (
          <div className="aspect-[4/3] w-full rounded-3xl bg-gradient-to-br from-sage-soft to-lavender-soft p-6">
            <MovementIllustration pattern={ex.pattern} />
          </div>
        )}
      </div>
      <Segmented
          className="mx-auto mt-2 w-60"
          value={view}
          onChange={setView}
          options={[
            { value: 'mouvement', label: 'Mouvement' },
            { value: 'machine', label: 'Machine' },
          ]}
        />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <PhotoInput
          label={photo ? 'Changer la photo de ma machine' : 'Ajouter la photo de ma machine'}
          onPhoto={async (blob) => {
            if (photo) await db.photos.delete(photo.id)
            await db.photos.put({ id: uid('ph_'), kind: 'machine', equipmentId: ex.equipment, date: new Date().toISOString(), blob })
            setView('machine')
            toast('Photo enregistrée sur votre appareil')
          }}
        />
        {photo && (
          <Button
            size="sm"
            variant="ghost"
            icon={<Trash2 size={15} />}
            onClick={async () => {
              if (await confirm({ title: 'Supprimer la photo ?', confirmLabel: 'Supprimer', danger: true })) await db.photos.delete(photo.id)
            }}
          >
            Supprimer
          </Button>
        )}
      </div>
      <p className="mt-1.5 text-xs text-muted">
        Visuels : illustrations schématiques et animation créées pour l’application (aucune photo externe). Votre photo s’applique à tous les exercices utilisant « {EQUIPMENT[ex.equipment].label} ».
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        <Badge tone="sand">{EQUIPMENT[ex.equipment].label}</Badge>
        {ex.extraEquipment?.map((e) => <Badge key={e} tone="sand">{EQUIPMENT[e].label}</Badge>)}
        <Badge tone="lavender">{DIFFICULTY_LABEL[ex.difficulty]}</Badge>
        <Badge tone="neutral">{CATEGORY_LABEL[ex.category]}</Badge>
        {ex.unilateral && <Badge tone="neutral">Unilatéral</Badge>}
      </div>

      <Card className="mt-4 flex items-center gap-4">
        <div className="flex w-[40%] shrink-0 gap-1">
          <BodySvg side="face" selected={heatSel} compact />
          <BodySvg side="dos" selected={heatSel} compact />
        </div>
        <div className="space-y-2 text-sm">
          <p>
            <span className="block font-semibold">Muscles principaux</span>
            {ex.primary.map((m) => MUSCLES[m].label).join(', ')}
          </p>
          {ex.secondary.length > 0 && (
            <p>
              <span className="block font-semibold">Muscles secondaires</span>
              {ex.secondary.map((m) => MUSCLES[m].label).join(', ')}
            </p>
          )}
        </div>
      </Card>

      <Button block size="lg" className="mt-4" icon={<Plus size={18} />} onClick={addToSession}>
        Ajouter à ma séance
      </Button>

      <SectionTitle>Réglage de la machine</SectionTitle>
      <p className="text-[15px] leading-relaxed">{ex.setup}</p>
      <SectionTitle>Position de départ</SectionTitle>
      <p className="text-[15px] leading-relaxed">{ex.start}</p>
      <SectionTitle>Le mouvement, étape par étape</SectionTitle>
      <ol className="space-y-2.5">
        {ex.steps.map((s, i) => (
          <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sm font-bold text-sage-strong">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <Card className="mt-4 flex gap-3 bg-lavender-soft">
        <Wind size={20} className="mt-0.5 shrink-0" />
        <p className="text-[15px]">
          <strong>Respiration : </strong>
          {ex.breathing}
        </p>
      </Card>
      {ex.beginnerTip && (
        <Card className="mt-3 bg-sage-soft text-[15px]">
          💡 <strong>Conseil débutante :</strong> {ex.beginnerTip}
        </Card>
      )}
      <SectionTitle>Erreurs fréquentes</SectionTitle>
      <ul className="space-y-1.5 text-[15px]">
        {ex.mistakes.map((m, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-rose">✕</span>
            {m}
          </li>
        ))}
      </ul>
      <SectionTitle>Précautions</SectionTitle>
      <Card className="flex gap-3 bg-sand-soft">
        <AlertTriangle size={20} className="mt-0.5 shrink-0" />
        <ul className="space-y-1 text-[15px]">
          {ex.precautions.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      </Card>

      <SectionTitle>Choisir sa charge</SectionTitle>
      <p className="text-[15px] leading-relaxed">{suggestNext(ex.id, sessions).text}</p>

      <SectionTitle>Mes performances</SectionTitle>
      {hist.length ? (
        <>
          {series.some((s) => s.charge) && (
            <Card className="mb-3 h-44 p-3">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted)' }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 16, border: 'none', background: 'var(--surface)' }} formatter={(v) => [`${v} kg`, 'Charge max']} />
                  <Line type="monotone" dataKey="charge" stroke="var(--sage-strong)" strokeWidth={3} dot={{ r: 4, fill: 'var(--sage-strong)' }} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}
          <div className="space-y-2">
            {hist.map((h) => (
              <Card key={h.sessionId + h.date} className="flex items-center justify-between p-3 text-sm">
                <span className="font-semibold">{formatShortDate(h.date)}</span>
                <span className="text-muted">
                  {ex.timeBased
                    ? h.maxDuration
                      ? secondsLabel(h.maxDuration)
                      : '—'
                    : `${h.sets.length} séries · ${h.sets.map((s) => s.reps ?? '?').join('/')} rép.${h.maxWeight ? ` · ${formatKg(h.maxWeight)}` : ''}`}
                </span>
              </Card>
            ))}
          </div>
        </>
      ) : (
        <EmptyState title="Pas encore réalisé" text="Vos charges et répétitions s’afficheront ici automatiquement." />
      )}

      <SectionTitle>Alternatives</SectionTitle>
      <div className="space-y-2.5">
        {[...new Map([...listedAlts, ...alts].map((e) => [e!.id, e!])).values()].slice(0, 6).map((e) => (
          <ExerciseRow key={e.id} ex={e} onClick={() => nav(`/exercices/${e.id}`)} />
        ))}
      </div>
    </main>
  )
}
