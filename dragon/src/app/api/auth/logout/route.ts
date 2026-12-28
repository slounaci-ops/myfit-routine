import { route } from '@/server/http'
import { closeSession } from '@/server/auth'
export const POST = route(null, async () => { await closeSession() })
