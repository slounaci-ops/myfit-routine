import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { Card, cx, PageHeader } from '../components/ui'
import { db } from '../db/db'
import { refreshAchievements } from '../db/actions'
import { ACHIEVEMENTS } from '../engine/achievements'
import { formatShortDate } from '../lib/dates'

export default function Achievements() {
  const unlocked = useLiveQuery(() => db.achievements.toArray(), [])
  useEffect(() => {
    void refreshAchievements()
  }, [])
  if (!unlocked) return null
  const map = new Map(unlocked.map((u) => [u.id, u.unlockedAt]))
  return (
    <main className="pb-nav px-5">
      <PageHeader title="Mes accomplissements" subtitle={`${map.size} sur ${ACHIEVEMENTS.length} · rien que pour vous`} back />
      <p className="mb-4 text-[15px] text-muted">De petites célébrations personnelles, sans classement ni comparaison. Chaque pas compte. 🌸</p>
      <div className="grid grid-cols-2 gap-3">
        {ACHIEVEMENTS.map((a) => {
          const at = map.get(a.id)
          return (
            <Card key={a.id} className={cx('flex flex-col items-start gap-2 p-4', at ? 'bg-gradient-to-br from-sage-soft to-lavender-soft' : 'opacity-60')}>
              <span className={cx('text-3xl', !at && 'grayscale')}>{a.emoji}</span>
              <p className="font-semibold leading-tight">{a.title}</p>
              <p className="text-xs text-muted">{a.description}</p>
              {at && <p className="text-xs font-semibold text-sage-strong">Obtenu le {formatShortDate(at)}</p>}
            </Card>
          )
        })}
      </div>
    </main>
  )
}
