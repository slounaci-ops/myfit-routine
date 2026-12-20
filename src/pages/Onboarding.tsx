import { ArrowRight, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HeroArt } from '../components/Hero'
import {
  EquipmentSection,
  GoalsSection,
  IdentitySection,
  LevelSection,
  PreferencesSection,
  RhythmSection,
  ZonesSection,
} from '../components/ProfileSections'
import { Button, ProgressBar } from '../components/ui'
import { APP_NAME } from '../config/app'
import type { Profile } from '../db/models'
import { saveProfile } from '../db/profile'
import { useProfile } from '../hooks/data'

const STEPS = [
  { title: 'Faisons connaissance', subtitle: 'Pour personnaliser votre expérience.', C: IdentitySection },
  { title: 'Votre niveau', subtitle: 'Il n’y a pas de mauvaise réponse.', C: LevelSection },
  { title: 'Votre rythme', subtitle: 'Ce qui est réaliste pour vous, sans pression.', C: RhythmSection },
  { title: 'Vos objectifs', subtitle: 'Choisissez-en autant que vous voulez.', C: GoalsSection },
  { title: 'Zones prioritaires', subtitle: 'Touchez les zones du corps que vous aimeriez travailler en priorité.', C: ZonesSection },
  { title: 'Vos préférences', subtitle: 'Exercices appréciés, à éviter, limitations.', C: PreferencesSection },
  { title: 'Votre salle', subtitle: 'Décochez les machines absentes de votre salle.', C: EquipmentSection },
]

export default function Onboarding() {
  const stored = useProfile()
  const nav = useNavigate()
  const [step, setStep] = useState(-1)
  const [draft, setDraft] = useState<Profile | null>(null)
  const p = draft ?? stored
  if (!p) return null
  const patch = (x: Partial<Profile>) => setDraft({ ...p, ...x })

  const finish = async () => {
    await saveProfile({ ...p, onboarded: true })
    nav('/', { replace: true })
  }

  if (step === -1) {
    return (
      <div className="pt-safe flex min-h-dvh flex-col px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <div className="flex flex-1 flex-col justify-center">
          <HeroArt className="animate-fade-up mx-auto max-w-sm" />
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-sage-strong">Bienvenue</p>
          <h1 className="mt-2 font-display text-4xl font-semibold leading-tight tracking-tight">{APP_NAME}</h1>
          <p className="mt-3 text-lg text-muted">
            Votre assistante sportive personnelle, douce et bienveillante, pour vous accompagner avant, pendant et après vos séances.
          </p>
          <ul className="mt-6 space-y-2 text-[15px]">
            <li>🌿 Des séances adaptées à votre temps et à votre énergie</li>
            <li>📈 Un suivi simple de vos progrès, sans jugement</li>
            <li>🔒 Vos données restent sur votre appareil</li>
          </ul>
        </div>
        <div className="space-y-2 pt-6">
          <Button block size="xl" onClick={() => setStep(0)} icon={<Sparkles size={20} />}>
            Personnaliser mon expérience
          </Button>
          <Button block variant="ghost" size="lg" onClick={finish}>
            Passer et découvrir l’application
          </Button>
        </div>
      </div>
    )
  }

  const S = STEPS[step]
  const last = step === STEPS.length - 1
  return (
    <div className="pt-safe flex min-h-dvh flex-col px-5">
      <div className="flex items-center gap-3 py-3">
        <ProgressBar value={(step + 1) / STEPS.length} />
        <span className="shrink-0 text-sm font-semibold text-muted tabular-nums">
          {step + 1}/{STEPS.length}
        </span>
      </div>
      <div key={step} className="animate-fade-up flex-1 pb-36">
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">{S.title}</h1>
        <p className="mb-6 mt-1 text-muted">{S.subtitle}</p>
        <S.C value={p} onChange={patch} />
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-lg border-t border-line/60 bg-bg/90 px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)] backdrop-blur-xl">
        <div className="flex gap-3">
          <Button variant="secondary" size="lg" onClick={() => setStep(step - 1)}>
            Retour
          </Button>
          <Button block size="lg" onClick={() => (last ? finish() : setStep(step + 1))} icon={!last && <ArrowRight size={18} />}>
            {last ? 'Terminer' : 'Continuer'}
          </Button>
        </div>
        {!last && (
          <button type="button" className="mt-2 w-full py-1.5 text-sm font-medium text-muted" onClick={() => setStep(step + 1)}>
            Passer cette étape
          </button>
        )}
      </div>
    </div>
  )
}
