import { CalendarDays, ChevronRight, Copy, Heart, PenLine, Play, Sparkles, Timer, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, EmptyState, IconButton, PageHeader, SectionTitle, useUI } from '../components/ui'
import { db } from '../db/db'
import { clonePlan, saveDraft } from '../db/actions'
import type { SessionPlan, SessionType } from '../db/models'
import { uidItem } from '../engine/generator'
import { useActiveSession, useProfile, useTemplates } from '../hooks/data'

const QUICK: { type: SessionType; label: string; emoji: string }[] = [
  { type: 'full_body', label: 'Full body', emoji: '🌿' },
  { type: 'fessiers_jambes', label: 'Fessiers & jambes', emoji: '🍑' },
  { type: 'haut', label: 'Haut du corps', emoji: '💪' },
  { type: 'bas', label: 'Bas du corps', emoji: '🦵' },
  { type: 'dos_posture', label: 'Dos & posture', emoji: '🧍‍♀️' },
  { type: 'abdos', label: 'Abdos & gainage', emoji: '🎯' },
  { type: 'cardio', label: 'Cardio', emoji: '🫁' },
  { type: 'mobilite', label: 'Mobilité', emoji: '🧘‍♀️' },
  { type: 'douce', label: 'Séance douce', emoji: '☁️' },
  { type: 'renforcement', label: 'Renforcement', emoji: '🏋️‍♀️' },
]

export default function Training() {
  const nav = useNavigate()
  const profile = useProfile()
  const templates = useTemplates()
  const active = useActiveSession()
  const { confirm, toast } = useUI()
  if (!profile) return null

  const manual = async () => {
    const plan: SessionPlan = {
      id: uidItem(),
      title: 'Ma séance',
      type: 'personnalisee',
      durationMin: profile.avgDuration,
      zones: [],
      dayGoal: 'tonification',
      energy: 2,
      intensity: 'moderee',
      items: [],
      createdAt: new Date().toISOString(),
      notes: [],
      equipment: profile.availableEquipment,
    }
    await saveDraft(plan)
    nav('/entrainement/apercu')
  }

  return (
    <main className="pb-nav px-5">
      <PageHeader title="Entraînement" subtitle="Préparez votre prochaine séance" />

      {active && (
        <Card className="mb-4 flex items-center gap-3 bg-sage-soft" as="button" onClick={() => nav('/seance')}>
          <Play className="text-sage-strong" />
          <span className="flex-1 font-semibold">Reprendre la séance en cours</span>
          <ChevronRight size={18} />
        </Card>
      )}

      <Card className="overflow-hidden border-0 bg-gradient-to-br from-sage-strong to-sage p-5 text-on-accent">
        <p className="font-display text-2xl font-semibold">Ma séance sur mesure</p>
        <p className="mt-1 opacity-90">Selon votre temps, votre énergie et les zones à travailler.</p>
        <Button variant="secondary" size="lg" className="mt-4 !text-ink" icon={<Sparkles size={18} />} onClick={() => nav('/entrainement/creer')}>
          Créer ma séance
        </Button>
      </Card>

      <SectionTitle>Séances rapides</SectionTitle>
      <div className="grid grid-cols-2 gap-2.5">
        {QUICK.map((q) => (
          <Card key={q.type} as="button" className="flex items-center gap-2.5 p-3.5" onClick={() => nav(`/entrainement/creer?type=${q.type}`)}>
            <span className="text-xl">{q.emoji}</span>
            <span className="text-sm font-semibold leading-tight">{q.label}</span>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <Card as="button" className="flex flex-col items-start gap-2 p-3.5" onClick={manual}>
          <PenLine size={20} className="text-sage-strong" />
          <span className="text-sm font-semibold leading-tight">Séance manuelle</span>
        </Card>
        <Card as="button" className="flex flex-col items-start gap-2 p-3.5" onClick={() => nav('/planning')}>
          <CalendarDays size={20} className="text-sage-strong" />
          <span className="text-sm font-semibold leading-tight">Planning</span>
        </Card>
        <Card as="button" className="flex flex-col items-start gap-2 p-3.5" onClick={() => nav('/outils')}>
          <Timer size={20} className="text-sage-strong" />
          <span className="text-sm font-semibold leading-tight">Chrono & minuteur</span>
        </Card>
      </div>

      <SectionTitle>Mes séances enregistrées</SectionTitle>
      {templates?.length ? (
        <div className="space-y-2.5">
          {templates.map((t) => (
            <Card key={t.id} className="flex items-center gap-2 p-3">
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={async () => {
                  await saveDraft(clonePlan(t.plan), { templateId: t.id })
                  await db.templates.update(t.id, { lastUsedAt: new Date().toISOString() })
                  nav('/entrainement/apercu')
                }}
              >
                <span className="block truncate font-semibold">{t.name}</span>
                <span className="block text-sm text-muted">
                  {t.plan.items.length} exercices · {t.plan.durationMin} min
                </span>
              </button>
              <IconButton label={t.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => db.templates.update(t.id, { favorite: !t.favorite })}>
                <Heart size={19} className={t.favorite ? 'fill-rose text-rose' : ''} />
              </IconButton>
              <IconButton
                label="Dupliquer"
                onClick={async () => {
                  await db.templates.put({ ...t, id: 't_' + uidItem(), name: `${t.name} (copie)`, createdAt: new Date().toISOString(), plan: clonePlan(t.plan) })
                  toast('Séance dupliquée')
                }}
              >
                <Copy size={18} />
              </IconButton>
              <IconButton
                label="Supprimer"
                className="text-rose"
                onClick={async () => {
                  if (await confirm({ title: 'Supprimer cette séance ?', text: t.name, confirmLabel: 'Supprimer', danger: true })) await db.templates.delete(t.id)
                }}
              >
                <Trash2 size={18} />
              </IconButton>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState title="Aucune séance enregistrée" text="Touchez le cœur sur l’aperçu d’une séance pour la retrouver ici." />
      )}
    </main>
  )
}
