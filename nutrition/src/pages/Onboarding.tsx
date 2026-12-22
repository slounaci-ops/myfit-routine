import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AboutSection, DietSection, GoalSection } from '../components/ProfileForm'
import { Button, Card, ProgressBar } from '../components/ui'
import { APP_NAME } from '../config/app'
import type { Profile } from '../db/models'
import { saveProfile } from '../db/profile'
import { computeTargets } from '../engine/targets'
import { useProfile } from '../hooks/data'

const STEPS = [
  { title: 'Faisons connaissance', subtitle: 'Pour estimer vos besoins (tout est facultatif).', C: AboutSection },
  { title: 'Activité & objectif', subtitle: 'Sans régime extrême : on avance en douceur.', C: GoalSection },
  { title: 'Votre alimentation', subtitle: 'Vos règles sont appliquées partout dans l’application.', C: DietSection },
]

export function PlateArt() {
  return (
    <svg viewBox="0 0 320 220" className="mx-auto h-auto w-full max-w-sm" aria-hidden="true">
      <defs>
        <linearGradient id="pg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--sage-soft)" />
          <stop offset="1" stopColor="var(--lavender-soft)" />
        </linearGradient>
      </defs>
      <path d="M40 160 C20 90 80 30 160 36 C240 42 300 90 286 150 C272 206 200 214 150 206 C96 198 56 214 40 160 Z" fill="url(#pg)" />
      <ellipse cx={160} cy={130} rx={86} ry={70} fill="var(--surface)" stroke="var(--line)" strokeWidth={3} />
      <ellipse cx={160} cy={130} rx={66} ry={52} fill="var(--bg)" />
      <path d="M160 130 L160 80 A66 52 0 0 1 222 148 Z" fill="var(--sage)" opacity={0.85} />
      <path d="M160 130 L222 148 A66 52 0 0 1 120 172 Z" fill="var(--sand)" />
      <path d="M160 130 L120 172 A66 52 0 0 1 160 80 Z" fill="var(--lavender)" opacity={0.8} />
      <circle cx={140} cy={110} r={9} fill="var(--rose)" />
      <circle cx={186} cy={104} r={6} fill="var(--sage-strong)" />
      <rect x={260} y={70} width={8} height={110} rx={4} fill="var(--sand)" />
      <rect x={52} y={70} width={8} height={110} rx={4} fill="var(--sand)" />
      <path d="M48 70 v26 M56 70 v26 M64 70 v26" stroke="var(--sand)" strokeWidth={4} strokeLinecap="round" />
    </svg>
  )
}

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
          <PlateArt />
          <h1 className="mt-6 font-display text-4xl font-semibold leading-tight tracking-tight">{APP_NAME}</h1>
          <p className="mt-3 text-lg text-muted">Votre suivi alimentaire bienveillant : macros, menus et courses, adaptés à vos règles.</p>
          <ul className="mt-6 space-y-2 text-[15px]">
            <li>🕌 Halal et sans alcool, toujours</li>
            <li>🚫 Cannelle et coriandre bannies (modifiable)</li>
            <li>🥛 Produits laitiers limités, à votre rythme</li>
            <li>🔒 Vos données restent sur votre téléphone</li>
          </ul>
        </div>
        <div className="space-y-2 pt-6">
          <Button block size="xl" onClick={() => setStep(0)}>
            Commencer
          </Button>
          <Button block variant="ghost" size="lg" onClick={finish}>
            Passer pour l’instant
          </Button>
        </div>
      </div>
    )
  }

  if (step === STEPS.length) {
    const t = computeTargets(p)
    return (
      <div className="pt-safe flex min-h-dvh flex-col px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <div className="flex-1 pt-6">
          <h1 className="font-display text-3xl font-semibold">Vos repères du jour</h1>
          <p className="mt-1 text-muted">Des repères, pas des règles : ils s’ajustent les jours de sport.</p>
          <Card className="mt-6 grid grid-cols-2 gap-4 p-5 text-center">
            {[
              ['Énergie', `${t.kcal} kcal`],
              ['Protéines', `${t.p} g`],
              ['Glucides', `${t.c} g`],
              ['Lipides', `${t.f} g`],
            ].map(([l, v]) => (
              <div key={l}>
                <p className="font-display text-2xl font-semibold">{v}</p>
                <p className="text-sm text-muted">{l}</p>
              </div>
            ))}
          </Card>
          <ul className="mt-4 space-y-2 text-sm text-muted">
            {t.explanation.map((e) => (
              <li key={e}>• {e}</li>
            ))}
          </ul>
        </div>
        <Button block size="xl" onClick={finish}>
          C’est parti
        </Button>
      </div>
    )
  }

  const S = STEPS[step]
  return (
    <div className="pt-safe flex min-h-dvh flex-col px-5">
      <div className="flex items-center gap-3 py-3">
        <ProgressBar value={(step + 1) / STEPS.length} />
        <span className="shrink-0 text-sm font-semibold text-muted">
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
          <Button block size="lg" onClick={() => setStep(step + 1)} icon={<ArrowRight size={18} />}>
            Continuer
          </Button>
        </div>
      </div>
    </div>
  )
}
