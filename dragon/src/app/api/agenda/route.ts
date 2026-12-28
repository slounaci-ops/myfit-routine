import { route } from '@/server/http'
import { loadAgenda } from '@/server/resources'
export const GET = route('lecture', () => loadAgenda())
