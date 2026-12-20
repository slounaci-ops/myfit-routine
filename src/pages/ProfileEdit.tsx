import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GoalsSection, IdentitySection, LevelSection, PreferencesSection, RhythmSection, ZonesSection } from '../components/ProfileSections'
import { Button, Card, PageHeader, SectionTitle, useUI } from '../components/ui'
import type { Profile } from '../db/models'
import { saveProfile } from '../db/profile'
import { useProfile } from '../hooks/data'

export default function ProfileEdit() {
  const stored = useProfile()
  const [p, setP] = useState<Profile | null>(null)
  const nav = useNavigate()
  const { toast } = useUI()
  useEffect(() => {
    if (stored && !p) setP(stored)
  }, [stored, p])
  if (!p) return null
  const patch = (x: Partial<Profile>) => setP({ ...p, ...x })
  const sections = [
    { t: 'Informations', C: IdentitySection },
    { t: 'Niveau', C: LevelSection },
    { t: 'Rythme', C: RhythmSection },
    { t: 'Objectifs', C: GoalsSection },
    { t: 'Zones prioritaires', C: ZonesSection },
    { t: 'Préférences', C: PreferencesSection },
  ]
  return (
    <main className="px-5 pb-[calc(env(safe-area-inset-bottom)+10rem)]">
      <PageHeader title="Mes informations" subtitle="Tout est modifiable à tout moment" back />
      {sections.map(({ t, C }) => (
        <section key={t}>
          <SectionTitle>{t}</SectionTitle>
          <Card className="p-4">
            <C value={p} onChange={patch} />
          </Card>
        </section>
      ))}
      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-20 mx-auto max-w-lg px-5">
        <div className="rounded-3xl bg-bg/80 p-2 backdrop-blur-xl">
          <Button
            block
            size="xl"
            onClick={async () => {
              await saveProfile(p)
              toast('Profil enregistré')
              nav(-1)
            }}
          >
            Enregistrer
          </Button>
        </div>
      </div>
    </main>
  )
}
