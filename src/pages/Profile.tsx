import { CalendarDays, ChevronRight, Database, Dumbbell, HeartPulse, Info, Timer, Trophy, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ThemeSelect } from '../components/ProfileSections'
import { Badge, Card, PageHeader, SectionTitle, Toggle } from '../components/ui'
import { APP_NAME, APP_VERSION } from '../config/app'
import { GOAL_LABEL } from '../data/goals'
import { saveProfile } from '../db/profile'
import { useProfile } from '../hooks/data'
import { canVibrate } from '../lib/feedback'

const LEVEL: Record<string, string> = { debutant: 'Débutante', intermediaire: 'Intermédiaire', avance: 'Confirmée' }

export default function Profile() {
  const p = useProfile()
  const nav = useNavigate()
  if (!p) return null
  const Row = ({ icon, label, hint, to }: { icon: ReactNode; label: string; hint?: string; to: string }) => (
    <button type="button" onClick={() => nav(to)} className="flex w-full items-center gap-3 py-3 text-left">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sage-soft text-sage-strong">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block truncate text-sm text-muted">{hint}</span>}
      </span>
      <ChevronRight size={18} className="text-muted" />
    </button>
  )
  return (
    <main className="pb-nav px-5">
      <PageHeader title="Profil" />
      <Card className="flex items-center gap-4 bg-gradient-to-br from-lavender-soft to-sage-soft">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface font-display text-2xl font-semibold text-sage-strong">
          {p.firstName ? p.firstName[0].toUpperCase() : <UserRound />}
        </span>
        <div className="min-w-0">
          <p className="font-display text-xl font-semibold">{p.firstName || 'Mon profil'}</p>
          <p className="text-sm text-muted">
            {LEVEL[p.level]} · {p.sessionsPerWeek} séance{p.sessionsPerWeek > 1 ? 's' : ''}/semaine · {p.avgDuration} min
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {p.goals.slice(0, 3).map((g) => (
              <Badge key={g} tone="neutral" className="bg-surface/70">
                {GOAL_LABEL[g]}
              </Badge>
            ))}
          </div>
        </div>
      </Card>

      <Card className="mt-4 divide-y divide-line/60 py-1">
        <Row icon={<UserRound size={19} />} label="Mes informations" hint="Objectifs, zones, niveau, préférences" to="/profil/infos" />
        <Row icon={<Dumbbell size={19} />} label="Mes machines" hint={`${p.availableEquipment.length} équipements · photos de ma salle`} to="/profil/machines" />
        <Row icon={<CalendarDays size={19} />} label="Planning" hint="Jours d’entraînement, programme 4 semaines" to="/planning" />
        <Row icon={<HeartPulse size={19} />} label="Suivi corporel" hint={p.bodyTrackingEnabled ? 'Activé' : 'Désactivé — facultatif'} to="/profil/corps" />
        <Row icon={<Trophy size={19} />} label="Mes accomplissements" to="/succes" />
        <Row icon={<Timer size={19} />} label="Chronomètre & minuteur" to="/outils" />
        <Row icon={<Database size={19} />} label="Données & confidentialité" hint="Sauvegarde, export, import, suppression" to="/profil/donnees" />
      </Card>

      <a href="./nutrition/" className="mt-4 flex items-center gap-3 rounded-3xl bg-gradient-to-br from-sand-soft to-lavender-soft p-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-surface text-xl">🥗</span>
        <span className="flex-1">
          <span className="block font-semibold">MyFit Nutrition</span>
          <span className="block text-sm text-muted">Suivi alimentaire, macros et menus halal</span>
        </span>
        <ChevronRight size={18} className="text-muted" />
      </a>

      <SectionTitle>Préférences</SectionTitle>
      <Card className="divide-y divide-line/60 py-1">
        <div className="py-3">
          <p className="mb-2 font-medium">Apparence</p>
          <ThemeSelect value={p} onChange={saveProfile} />
        </div>
        <Toggle label="Mode débutante" description="Consignes détaillées affichées pendant la séance" checked={p.beginnerMode} onChange={(v) => saveProfile({ beginnerMode: v })} />
        <Toggle label="Son en fin de récupération" checked={p.sound} onChange={(v) => saveProfile({ sound: v })} />
        <Toggle
          label="Vibration"
          description={canVibrate ? 'En fin de récupération' : 'Non prise en charge par Safari sur iPhone : le son prend le relais'}
          checked={p.vibration}
          onChange={(v) => saveProfile({ vibration: v })}
        />
        <Toggle label="Garder l’écran allumé" description="Pendant une séance en cours" checked={p.keepAwake} onChange={(v) => saveProfile({ keepAwake: v })} />
      </Card>

      <div className="mt-8 flex items-start gap-2 text-sm text-muted">
        <Info size={16} className="mt-0.5 shrink-0" />
        <p>
          {APP_NAME} · version {APP_VERSION}. Sans publicité, sans suivi, sans compte : vos données restent sur cet appareil. Cette application ne remplace pas l’avis d’un professionnel de santé.
        </p>
      </div>
    </main>
  )
}
