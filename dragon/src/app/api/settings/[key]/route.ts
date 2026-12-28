import { route } from '@/server/http'
import { HttpError } from '@/server/auth'
import { getApp, getEvent, getRights } from '@/server/resources'
import { getDb } from '@/server/db'
import { settings } from '@/server/schema'
import { SETTINGS } from '@/server/validation'
import { hasRole } from '@/lib/constants'
type K = keyof typeof SETTINGS
const read = { event: getEvent, app: getApp, rights: getRights }
const check = (k: string) => { if (!Object.hasOwn(SETTINGS, k)) throw new HttpError(404, 'Réglage inconnu.'); return k as K }
export const GET = route<{ key: string }>('lecture', (_r, { params }) => read[check(params.key)]())
export const PUT = route<{ key: string }>('organisateur', async (req, { params, user }) => {
  const key = check(params.key), body = (await req.json()) as Record<string, unknown>
  // Le budget consacré à l'IA et le modèle engagent des frais : réservés à l'administrateur.
  if (key === 'app' && !hasRole(user.role, 'admin')) { const cur = await getApp(); body.aiMonthlyBudgetUsd = cur.aiMonthlyBudgetUsd; body.model = cur.model }
  const value = SETTINGS[key].parse({ ...(await read[key]()), ...body })
  await (await getDb()).insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } })
  return value
})
